
import json
import os
import secrets
from typing import Any

import httpx2
import uvicorn
from pydantic import AnyHttpUrl, TypeAdapter

from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings
from mcp.server.mcpserver import MCPServer
from mcp.server.mcpserver.exceptions import (
    ResourceNotFoundError,
    ToolError,
)


# ---------------------------------------------------------
# Настройки
# ---------------------------------------------------------

SERVER_HOST = "127.0.0.1"
SERVER_PORT = 8000

BOOKS_API_URL = os.getenv(
    "BOOKS_API_URL",
    "https://mocks.academy.sharapov.biz/openlibrary/search.json",
)

MCP_TOKEN = os.getenv("BOOKWISE_MCP_TOKEN", "")

HTTP_TIMEOUT = 10.0
USER_AGENT = "BookWise/1.0 (educational project)"

if not MCP_TOKEN:
    raise RuntimeError(
        "Не задан BOOKWISE_MCP_TOKEN. "
        "Укажите токен в переменных окружения."
    )


# ---------------------------------------------------------
# Импорт базы данных
# ---------------------------------------------------------

from db import (
    init_db,
    list_books as db_list_books,
    get_book as db_get_book,
    add_book as db_add_book,
    update_book as db_update_book,
    delete_book as db_delete_book,
    get_catalog_stats as db_get_catalog_stats,
)


# ---------------------------------------------------------
# Проверка токена
# ---------------------------------------------------------

class StaticTokenVerifier(TokenVerifier):
    """Проверяет статический Bearer-токен MCP-клиента."""

    async def verify_token(self, token: str) -> AccessToken | None:
        if not secrets.compare_digest(token, MCP_TOKEN):
            return None

        return AccessToken(
            token=token,
            client_id="bookwise-web",
            scopes=["books:read", "books:write"],
        )


url_adapter = TypeAdapter(AnyHttpUrl)

auth_settings = AuthSettings(
    issuer_url=url_adapter.validate_python("https://bookwise.local"),
    resource_server_url=url_adapter.validate_python(
        f"http://{SERVER_HOST}:{SERVER_PORT}"
    ),
    required_scopes=["books:read"],
)


server = MCPServer(
    "BookWise",
    version="1.0.0",
    instructions=(
        "Ты работаешь с каталогом общедоступной библиотеки BookWise. "
        "Используй инструменты для поиска и управления книгами. "
        "Не выдумывай сведения о книгах. "
        "Перед безвозвратным удалением книги обязательно получи "
        "подтверждение пользователя и передай confirm=true."
    ),
    token_verifier=StaticTokenVerifier(),
    auth=auth_settings,
)


# ---------------------------------------------------------
# Вспомогательные функции
# ---------------------------------------------------------

def validate_text(value: str, field_name: str, max_length: int = 300) -> str:
    """Проверяет обязательную текстовую строку."""
    value = value.strip()

    if not value:
        raise ToolError(f"Поле «{field_name}» не должно быть пустым.")

    if len(value) > max_length:
        raise ToolError(
            f"Поле «{field_name}» слишком длинное. "
            f"Максимум: {max_length} символов."
        )

    return value


def validate_book_id(book_id: int) -> None:
    if book_id <= 0:
        raise ToolError("Идентификатор книги должен быть положительным числом.")


def normalize_external_book(item: dict[str, Any]) -> dict[str, Any]:
    """Приводит запись внешнего каталога к единому формату."""
    authors = item.get("author_name") or item.get("authors") or []
    if isinstance(authors, list):
        author = ", ".join(str(value) for value in authors[:5])
    else:
        author = str(authors)

    return {
        "external_id": item.get("key") or item.get("id"),
        "title": item.get("title") or "Название неизвестно",
        "author": author or "Автор неизвестен",
        "year": item.get("first_publish_year"),
        "isbn": (item.get("isbn") or [None])[0]
        if isinstance(item.get("isbn"), list)
        else item.get("isbn"),
        "edition_count": item.get("edition_count"),
        "cover_id": item.get("cover_i"),
    }


# ---------------------------------------------------------
# MCP TOOL 1. Поиск во внешнем каталоге
# ---------------------------------------------------------

@server.tool()
async def search_external_books(query: str, limit: int = 10) -> dict[str, Any]:
    """
    Ищет книги во внешнем образовательном каталоге.

    Используй этот инструмент, когда нужно найти книгу,
    которой может ещё не быть в локальном каталоге.
    """
    query = validate_text(query, "Поисковый запрос", 200)

    if not 1 <= limit <= 20:
        raise ToolError("Параметр limit должен быть от 1 до 20.")

    try:
        async with httpx2.AsyncClient(
            timeout=HTTP_TIMEOUT,
            headers={"User-Agent": USER_AGENT},
        ) as client:
            response = await client.get(
                BOOKS_API_URL,
                params={"q": query, "limit": limit},
            )
            response.raise_for_status()
            payload = response.json()

    except httpx2.TimeoutException as exc:
        raise ToolError(
            "Внешний каталог не ответил вовремя. "
            "Повторите поиск немного позже."
        ) from exc
    except httpx2.HTTPStatusError as exc:
        raise ToolError(
            f"Внешний каталог вернул HTTP {exc.response.status_code}. "
            "Попробуйте повторить запрос позже."
        ) from exc
    except httpx2.RequestError as exc:
        raise ToolError(
            "Не удалось подключиться к внешнему каталогу. "
            "Проверьте интернет-соединение и повторите запрос."
        ) from exc
    except ValueError as exc:
        raise ToolError(
            "Внешний каталог вернул данные в неизвестном формате."
        ) from exc

    if isinstance(payload, dict):
        raw_items = payload.get("docs", payload.get("results", []))
    elif isinstance(payload, list):
        raw_items = payload
    else:
        raw_items = []

    if not isinstance(raw_items, list):
        raise ToolError("Внешний каталог вернул некорректный список книг.")

    books = [
        normalize_external_book(item)
        for item in raw_items[:limit]
        if isinstance(item, dict)
    ]

    return {
        "query": query,
        "count": len(books),
        "books": books,
        "source": BOOKS_API_URL,
    }


# ---------------------------------------------------------
# MCP TOOL 2. Список книг
# ---------------------------------------------------------

@server.tool()
def list_books(search: str = "", limit: int = 100, offset: int = 0) -> dict[str, Any]:
    """
    Показывает книги локального каталога библиотеки.

    Можно указать часть названия, автора или ISBN.
    """
    if len(search) > 200:
        raise ToolError("Поисковая строка не должна превышать 200 символов.")

    try:
        books = db_list_books(
            search=search.strip() or None,
            limit=limit,
            offset=offset,
        )
    except ValueError as exc:
        raise ToolError(str(exc)) from exc

    return {
        "count": len(books),
        "books": books,
        "limit": limit,
        "offset": offset,
    }


# ---------------------------------------------------------
# MCP TOOL 3. Получение одной книги
# ---------------------------------------------------------

@server.tool()
def get_book(book_id: int) -> dict[str, Any]:
    """Возвращает полную информацию о книге по её ID."""
    validate_book_id(book_id)

    book = db_get_book(book_id)

    if book is None:
        raise ToolError(f"Книга с ID {book_id} не найдена.")

    return book


# ---------------------------------------------------------
# MCP TOOL 4. Добавление книги
# ---------------------------------------------------------

@server.tool()
def add_book(
    title: str,
    author: str,
    year: int | None = None,
    isbn: str | None = None,
    description: str | None = None,
    external_id: str | None = None,
) -> dict[str, Any]:
    """Добавляет новую книгу в локальный каталог библиотеки."""
    title = validate_text(title, "Название", 300)
    author = validate_text(author, "Автор", 200)

    if year is not None and not 0 <= year <= 2100:
        raise ToolError("Год издания должен быть от 0 до 2100.")

    if isbn is not None and len(isbn) > 30:
        raise ToolError("ISBN не должен превышать 30 символов.")

    if description is not None and len(description) > 5000:
        raise ToolError("Описание не должно превышать 5000 символов.")

    if external_id is not None and len(external_id) > 200:
        raise ToolError("Внешний ID слишком длинный.")

    try:
        return db_add_book(
            title=title,
            author=author,
            year=year,
            isbn=isbn.strip() if isbn else None,
            description=description.strip() if description else None,
            external_id=external_id.strip() if external_id else None,
        )
    except Exception as exc:
        raise ToolError(
            "Не удалось добавить книгу. Проверьте данные и повторите попытку."
        ) from exc


# ---------------------------------------------------------
# MCP TOOL 5. Изменение книги
# ---------------------------------------------------------

@server.tool()
def update_book(
    book_id: int,
    title: str | None = None,
    author: str | None = None,
    year: int | None = None,
    isbn: str | None = None,
    description: str | None = None,
) -> dict[str, Any]:
    """Изменяет информацию о существующей книге."""
    validate_book_id(book_id)

    if title is not None:
        title = validate_text(title, "Название", 300)

    if author is not None:
        author = validate_text(author, "Автор", 200)

    if year is not None and not 0 <= year <= 2100:
        raise ToolError("Год издания должен быть от 0 до 2100.")

    if isbn is not None and len(isbn) > 30:
        raise ToolError("ISBN не должен превышать 30 символов.")

    if description is not None and len(description) > 5000:
        raise ToolError("Описание не должно превышать 5000 символов.")

    try:
        book = db_update_book(
            book_id=book_id,
            title=title,
            author=author,
            year=year,
            isbn=isbn,
            description=description,
        )
    except ValueError as exc:
        raise ToolError(str(exc)) from exc

    if book is None:
        raise ToolError(f"Книга с ID {book_id} не найдена.")

    return book


# ---------------------------------------------------------
# MCP TOOL 6. Безвозвратное удаление книги
# ---------------------------------------------------------

@server.tool()
def delete_book(book_id: int, confirm: bool = False) -> dict[str, Any]:
    """
    Безвозвратно удаляет книгу из локального каталога.

    Перед вызовом необходимо получить явное подтверждение пользователя.
    Без confirm=true удаление не выполняется.
    """
    validate_book_id(book_id)

    if not confirm:
        raise ToolError(
            "Удаление не выполнено. Сначала получите подтверждение "
            "пользователя, затем повторите вызов с confirm=true."
        )

    book = db_get_book(book_id)

    if book is None:
        raise ToolError(f"Книга с ID {book_id} не найдена.")

    deleted = db_delete_book(book_id)

    if not deleted:
        raise ToolError("Не удалось удалить книгу. Повторите попытку.")

    return {
        "success": True,
        "message": "Книга безвозвратно удалена из каталога.",
        "deleted_book": book,
    }


# ---------------------------------------------------------
# MCP TOOL 7. Статистика каталога
# ---------------------------------------------------------

@server.tool()
def get_catalog_stats() -> dict[str, int]:
    """Показывает количество книг и авторов в локальном каталоге."""
    return db_get_catalog_stats()


# ---------------------------------------------------------
# MCP RESOURCE 1. Список книг
# ---------------------------------------------------------

@server.resource("books://catalog")
def catalog_resource() -> str:
    """
    Полный список книг локального каталога.

    Этот ресурс используется веб-панелью для отображения каталога.
    """
    books = db_list_books(limit=500, offset=0)

    return json.dumps(
        {
            "count": len(books),
            "books": books,
        },
        ensure_ascii=False,
        default=str,
    )


# ---------------------------------------------------------
# MCP RESOURCE 2. Одна книга по ID
# ---------------------------------------------------------

@server.resource("books://{book_id}")
def book_resource(book_id: str) -> str:
    """Возвращает данные одной книги по ID."""
    try:
        parsed_id = int(book_id)
    except ValueError as exc:
        raise ResourceNotFoundError(
            "Идентификатор книги должен быть числом."
        ) from exc

    book = db_get_book(parsed_id)

    if book is None:
        raise ResourceNotFoundError(
            f"Книга с ID {parsed_id} не найдена."
        )

    return json.dumps(book, ensure_ascii=False, default=str)


# ---------------------------------------------------------
# MCP PROMPT. Помощник поиска книг
# ---------------------------------------------------------

@server.prompt()
def book_search_prompt(theme: str) -> str:
    """
    Формирует инструкцию для поиска книг по заданной теме.

    Аргумент theme задаёт тему или предмет поиска.
    """
    theme = validate_text(theme, "Тема поиска", 200)

    return (
        "Ты — библиотечный помощник BookWise.\n"
        f"Тема поиска: {theme}\n\n"
        "Найди подходящие книги с помощью инструмента "
        "search_external_books.\n"
        "Если нужно проверить наличие книги в локальном каталоге, "
        "используй list_books.\n"
        "Не придумывай названия, авторов и годы издания. "
        "Отделяй найденные сведения от предположений."
    )


# ---------------------------------------------------------
# Запуск сервера
# ---------------------------------------------------------

def main() -> None:
    """Инициализирует базу и запускает Streamable HTTP сервер."""
    init_db()

    app = server.streamable_http_app(
        host=SERVER_HOST,
    )

    print(
        f"BookWise MCP запущен: "
        f"http://{SERVER_HOST}:{SERVER_PORT}/mcp"
    )

    uvicorn.run(
        app,
        host=SERVER_HOST,
        port=SERVER_PORT,
        log_level="info",
    )


if __name__ == "__main__":
    main()
