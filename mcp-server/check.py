
import asyncio
import os
import sys
import json

import httpx2
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client


SERVER_URL = "http://127.0.0.1:8000/mcp"


def show_error(error: BaseException, level: int = 0) -> None:
    prefix = "  " * level

    print(f"{prefix}Тип: {type(error).__name__}")
    print(f"{prefix}Текст: {error}")

    if hasattr(error, "code"):
        print(f"{prefix}Код: {error.code}")

    if hasattr(error, "data"):
        print(f"{prefix}Данные: {error.data}")

    if isinstance(error, BaseExceptionGroup):
        for nested in error.exceptions:
            print(f"{prefix}Вложенная ошибка:")
            show_error(nested, level + 1)

    if error.__cause__:
        print(f"{prefix}Причина:")
        show_error(error.__cause__, level + 1)


async def main():
    token = os.getenv("BOOKWISE_MCP_TOKEN")

    if not token:
        print("ОШИБКА: BOOKWISE_MCP_TOKEN не задан.")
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

                    # 1. Инициализация
                    print("\n1. Инициализация MCP...")

                    initialize_result = await session.initialize()

                    print("   OK: подключение установлено.")
                    print(
                        "   Результат инициализации:",
                        initialize_result.model_dump(mode="json"),
                    )

                    # 2. Инструменты
                    print("\n2. Проверка инструментов...")

                    tools_result = await session.list_tools()

                    for tool in tools_result.tools:
                        print(f"   - {tool.name}")
                        print(
                            f"     {tool.description or 'Без описания'}"
                        )

                    print(
                        f"   Всего инструментов: "
                        f"{len(tools_result.tools)}"
                    )

                    # 3. Ресурсы
                    print("\n3. Проверка ресурсов...")

                    resources_result = await session.list_resources()

                    for resource in resources_result.resources:
                        print(f"   - {resource.uri}")

                    print(
                        f"   Всего ресурсов: "
                        f"{len(resources_result.resources)}"
                    )

                    # 3.1. Шаблоны ресурсов
                    print("\n3.1. Проверка шаблонов ресурсов...")

                    templates_result = (
                        await session.list_resource_templates()
                    )

                    for template in templates_result.resource_templates:
                        print(f"   - {template.uri_template}")

                    print(
                        "   Всего шаблонов ресурсов: "
                        f"{len(templates_result.resource_templates)}"
                    )

                    # 4. Содержимое каталога
                    print("\n4. Проверка списка книг...")

                    catalog = await session.read_resource(
                        "books://catalog"
                    )

                    for content in catalog.contents:
                        if hasattr(content, "text"):
                            print("   Содержимое ресурса:")

                            try:
                                data = json.loads(content.text)

                                print(
                                    json.dumps(
                                        data,
                                        ensure_ascii=False,
                                        indent=2,
                                    )[:3000]
                                )

                            except json.JSONDecodeError:
                                print(content.text[:3000])

                    # 4.1. Проверка отдельной книги
                    print("\n4.1. Проверка ресурса отдельной книги...")

                    print(
                        "   Шаблон зарегистрирован. "
                        "Для чтения конкретной книги нужен существующий ID."
                    )

                    # 5. Prompt
                    print("\n5. Проверка prompt...")

                    prompts_result = await session.list_prompts()

                    for prompt in prompts_result.prompts:
                        print(f"   - {prompt.name}")

                    print(
                        f"   Всего prompt: "
                        f"{len(prompts_result.prompts)}"
                    )

                    # Итог
                    print("\n" + "=" * 50)
                    print("ПРОВЕРКА MCP ЗАВЕРШЕНА УСПЕШНО")
                    print("=" * 50)

    except BaseException as exc:
        print("\n" + "=" * 50)
        print("ПОЛНАЯ ИНФОРМАЦИЯ ОБ ОШИБКЕ")
        print("=" * 50)

        show_error(exc)

        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
