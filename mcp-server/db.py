
import os
import sqlite3
from pathlib import Path
from typing import Any


BASE_DIR = Path(__file__).resolve().parent
DB_PATH = Path(os.getenv("BOOKWISE_DB_PATH", BASE_DIR / "bookwise.db"))


def get_connection() -> sqlite3.Connection:
    """Создаёт подключение к SQLite."""
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def init_db() -> None:
    """Создаёт таблицу книг, если она ещё не существует."""
    with get_connection() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS books (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                author TEXT NOT NULL,
                year INTEGER,
                isbn TEXT,
                description TEXT,
                external_id TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_books_title
            ON books(title)
            """
        )
        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS idx_books_author
            ON books(author)
            """
        )


def row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    """Преобразует строку SQLite в обычный словарь."""
    return dict(row)


def list_books(
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[dict[str, Any]]:
    """Возвращает список книг с необязательным поиском."""
    if not 1 <= limit <= 500:
        raise ValueError("Количество книг должно быть от 1 до 500.")
    if offset < 0:
        raise ValueError("Смещение не может быть отрицательным.")

    with get_connection() as connection:
        if search:
            pattern = f"%{search.strip()}%"
            rows = connection.execute(
                """
                SELECT * FROM books
                WHERE title LIKE ? OR author LIKE ? OR isbn LIKE ?
                ORDER BY title COLLATE NOCASE
                LIMIT ? OFFSET ?
                """,
                (pattern, pattern, pattern, limit, offset),
            ).fetchall()
        else:
            rows = connection.execute(
                """
                SELECT * FROM books
                ORDER BY title COLLATE NOCASE
                LIMIT ? OFFSET ?
                """,
                (limit, offset),
            ).fetchall()

    return [row_to_dict(row) for row in rows]


def get_book(book_id: int) -> dict[str, Any] | None:
    """Возвращает одну книгу по идентификатору."""
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM books WHERE id = ?",
            (book_id,),
        ).fetchone()

    return row_to_dict(row) if row else None


def add_book(
    title: str,
    author: str,
    year: int | None = None,
    isbn: str | None = None,
    description: str | None = None,
    external_id: str | None = None,
) -> dict[str, Any]:
    """Добавляет книгу в каталог."""
    with get_connection() as connection:
        cursor = connection.execute(
            """
            INSERT INTO books
                (title, author, year, isbn, description, external_id)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (title, author, year, isbn, description, external_id),
        )
        book_id = cursor.lastrowid

    result = get_book(int(book_id))
    if result is None:
        raise RuntimeError("Не удалось получить добавленную книгу.")

    return result


def update_book(
    book_id: int,
    title: str | None = None,
    author: str | None = None,
    year: int | None = None,
    isbn: str | None = None,
    description: str | None = None,
) -> dict[str, Any] | None:
    """Изменяет переданные поля книги."""
    allowed_fields = {
        "title": title,
        "author": author,
        "year": year,
        "isbn": isbn,
        "description": description,
    }

    updates = {
        field: value
        for field, value in allowed_fields.items()
        if value is not None
    }

    if not updates:
        raise ValueError("Укажите хотя бы одно поле для изменения.")

    assignments = ", ".join(f"{field} = ?" for field in updates)
    values = list(updates.values())

    with get_connection() as connection:
        cursor = connection.execute(
            f"""
            UPDATE books
            SET {assignments}, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
            """,
            (*values, book_id),
        )

        if cursor.rowcount == 0:
            return None

    return get_book(book_id)


def delete_book(book_id: int) -> bool:
    """Безвозвратно удаляет книгу из каталога."""
    with get_connection() as connection:
        cursor = connection.execute(
            "DELETE FROM books WHERE id = ?",
            (book_id,),
        )

    return cursor.rowcount > 0


def get_catalog_stats() -> dict[str, int]:
    """Возвращает количество книг и авторов в каталоге."""
    with get_connection() as connection:
        row = connection.execute(
            """
            SELECT
                COUNT(*) AS total_books,
                COUNT(DISTINCT author) AS total_authors
            FROM books
            """
        ).fetchone()

    return {
        "total_books": int(row["total_books"]),
        "total_authors": int(row["total_authors"]),
    }
