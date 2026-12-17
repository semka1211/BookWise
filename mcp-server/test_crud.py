
import asyncio
import os
import sys
import json

import httpx2
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client


SERVER_URL = "http://127.0.0.1:8000/mcp"

TEST_BOOK = {
    "title": "Тестовая книга BookWise",
    "author": "Тестовый автор",
    "year": 2024,
    "isbn": "9780000000001",
    "description": "Тестовая запись для проверки MCP CRUD.",
}


def print_success(message):
    print(f"  [OK] {message}")


def print_failure(message):
    print(f"  [ОШИБКА] {message}")


def get_field(obj, name, default=None):
    """Безопасно получает поле из Pydantic-модели или словаря."""
    if isinstance(obj, dict):
        return obj.get(name, default)

    return getattr(obj, name, default)


def get_result_data(result):
    """Извлекает данные из ответа MCP SDK 2.x."""

    is_error = get_field(result, "is_error", False)

    if is_error:
        messages = []

        for item in get_field(result, "content", []) or []:
            text = get_field(item, "text")
            if text:
                messages.append(text)

        raise RuntimeError(
            "; ".join(messages) or "Ошибка MCP-инструмента."
        )

    structured = get_field(result, "structured_content")

    if structured is not None:
        if isinstance(structured, dict) and "result" in structured:
            return structured["result"]

        return structured

    for item in get_field(result, "content", []) or []:
        text = get_field(item, "text")

        if text:
            try:
                return json.loads(text)
            except json.JSONDecodeError:
                return text

    return None


def check(condition, success_message, error_message):
    if condition:
        print_success(success_message)
        return True

    print_failure(error_message)
    return False


async def main():
    token = os.getenv("BOOKWISE_MCP_TOKEN")

    if not token:
        print_failure("BOOKWISE_MCP_TOKEN не задан.")
        sys.exit(1)

    http_client = httpx2.AsyncClient(
        headers={
            "Authorization": f"Bearer {token}",
        },
        timeout=httpx2.Timeout(
            30.0,
            read=300.0,
        ),
        trust_env=False,
    )

    book_id = None
    tests_passed = 0
    tests_failed = 0

    def verify(condition, success_message, error_message):
        nonlocal tests_passed, tests_failed

        if check(condition, success_message, error_message):
            tests_passed += 1
        else:
            tests_failed += 1

    try:
        async with http_client:
            async with streamable_http_client(
                SERVER_URL,
                http_client=http_client,
            ) as (read_stream, write_stream):

                async with ClientSession(
                    read_stream,
                    write_stream,
                ) as session:

                    print("\n" + "=" * 55)
                    print("BOOKWISE — CRUD ТЕСТИРОВАНИЕ")
                    print("=" * 55)

                    await session.initialize()
                    print_success("Подключение к MCP установлено.")

                    # 1. Начальная статистика
                    print("\n1. Проверка начальной статистики")

                    stats_before = get_result_data(
                        await session.call_tool(
                            "get_catalog_stats",
                            {},
                        )
                    )

                    print("  Начальная статистика:", stats_before)

                    # 2. Добавление книги
                    print("\n2. Добавление книги")

                    added = get_result_data(
                        await session.call_tool(
                            "add_book",
                            TEST_BOOK,
                        )
                    )

                    if isinstance(added, dict):
                        book_id = added.get("id")

                    verify(
                        isinstance(book_id, int) and book_id > 0,
                        f"Книга добавлена. ID: {book_id}",
                        f"Не удалось получить ID добавленной книги: {added}",
                    )

                    if not book_id:
                        raise RuntimeError(
                            "Тест остановлен: книга не была добавлена."
                        )

                    # 3. Получение книги
                    print("\n3. Получение книги по ID")

                    received = get_result_data(
                        await session.call_tool(
                            "get_book",
                            {"book_id": book_id},
                        )
                    )

                    verify(
                        isinstance(received, dict)
                        and received.get("title") == TEST_BOOK["title"],
                        "Книга успешно получена по ID.",
                        "Данные полученной книги не совпадают.",
                    )

                    # 4. Поиск книги
                    print("\n4. Поиск книги в каталоге")

                    search_result = get_result_data(
                        await session.call_tool(
                            "list_books",
                            {
                                "search": "Тестовая книга BookWise",
                                "limit": 100,
                                "offset": 0,
                            },
                        )
                    )

                    found_books = search_result.get("books", [])

                    verify(
                        any(
                            book.get("id") == book_id
                            for book in found_books
                        ),
                        "Книга найдена через list_books.",
                        "Книга не найдена в каталоге.",
                    )

                    # 5. Изменение книги
                    print("\n5. Изменение книги")

                    updated = get_result_data(
                        await session.call_tool(
                            "update_book",
                            {
                                "book_id": book_id,
                                "title": "Обновлённая тестовая книга BookWise",
                                "description": "Описание после обновления.",
                            },
                        )
                    )

                    verify(
                        isinstance(updated, dict)
                        and updated.get("title")
                        == "Обновлённая тестовая книга BookWise",
                        "Название книги успешно изменено.",
                        "Изменение книги не подтвердилось.",
                    )

                    # 6. Ресурс отдельной книги
                    print("\n6. Чтение ресурса отдельной книги")

                    resource_result = await session.read_resource(
                        f"books://{book_id}"
                    )

                    resource_data = None

                    for item in resource_result.contents:
                        text = get_field(item, "text")

                        if text:
                            resource_data = json.loads(text)
                            break

                    verify(
                        isinstance(resource_data, dict)
                        and resource_data.get("id") == book_id
                        and resource_data.get("title")
                        == "Обновлённая тестовая книга BookWise",
                        "Ресурс отдельной книги возвращает актуальные данные.",
                        "Ресурс отдельной книги вернул неверные данные.",
                    )

                    # 7. Статистика после добавления
                    print("\n7. Проверка статистики")

                    stats_after_add = get_result_data(
                        await session.call_tool(
                            "get_catalog_stats",
                            {},
                        )
                    )

                    verify(
                        stats_after_add.get("total_books")
                        == stats_before.get("total_books", 0) + 1,
                        "Количество книг увеличилось на 1.",
                        "Статистика после добавления некорректна.",
                    )

                    # 8. Удаление
                    print("\n8. Удаление тестовой книги")

                    deleted = get_result_data(
                        await session.call_tool(
                            "delete_book",
                            {
                                "book_id": book_id,
                                "confirm": True,
                            },
                        )
                    )

                    verify(
                        isinstance(deleted, dict)
                        and deleted.get("success") is True,
                        "Тестовая книга удалена.",
                        "Удаление книги не подтвердилось.",
                    )

                    # 9. Проверка отсутствия
                    print("\n9. Проверка после удаления")

                    missing = await session.call_tool(
                        "get_book",
                        {"book_id": book_id},
                    )

                    verify(
                        get_field(missing, "is_error", False),
                        "Удалённая книга больше не доступна по ID.",
                        "Удалённая книга всё ещё доступна.",
                    )

                    # 10. Финальная статистика
                    print("\n10. Проверка финальной статистики")

                    stats_final = get_result_data(
                        await session.call_tool(
                            "get_catalog_stats",
                            {},
                        )
                    )

                    verify(
                        stats_final.get("total_books")
                        == stats_before.get("total_books", 0),
                        "Количество книг вернулось к исходному значению.",
                        "Финальная статистика не совпадает с исходной.",
                    )

                    # Итог
                    print("\n" + "=" * 55)
                    print("РЕЗУЛЬТАТ CRUD-ТЕСТИРОВАНИЯ")
                    print("=" * 55)

                    print(f"Успешно: {tests_passed}")
                    print(f"Ошибок: {tests_failed}")

                    if tests_failed == 0:
                        print("\nВСЕ CRUD-ТЕСТЫ ПРОЙДЕНЫ УСПЕШНО.")
                    else:
                        print("\nЕСТЬ НЕПРОЙДЕННЫЕ ТЕСТЫ.")
                        sys.exit(1)

    except BaseException as error:
        print("\n" + "=" * 55)
        print("КРИТИЧЕСКАЯ ОШИБКА ТЕСТИРОВАНИЯ")
        print("=" * 55)

        def show_error(err, level=0):
            prefix = "  " * level

            print(f"{prefix}Тип: {type(err).__name__}")
            print(f"{prefix}Сообщение: {err!r}")

            if hasattr(err, "code"):
                print(f"{prefix}Код: {err.code}")

            if hasattr(err, "data"):
                print(f"{prefix}Данные: {err.data}")

            if isinstance(err, BaseExceptionGroup):
                for nested in err.exceptions:
                    show_error(nested, level + 1)

            if err.__cause__:
                show_error(err.__cause__, level + 1)

        show_error(error)
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
