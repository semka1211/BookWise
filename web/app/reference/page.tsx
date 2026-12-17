
"use client";

import { useState, type FormEvent } from "react";

interface ExternalBook {
  external_id: string | null;
  title: string;
  author: string;
  year: number | null;
  isbn: string | null;
  edition_count: number | null;
  cover_id: number | null;
}

interface SearchResponse {
  success: boolean;
  query?: string;
  count?: number;
  books?: ExternalBook[];
  error?: string;
}

export default function ReferencePage() {
  const [query, setQuery] = useState("");
  const [books, setBooks] = useState<ExternalBook[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [addedBooks, setAddedBooks] = useState<string[]>([]);
  const [message, setMessage] = useState("");

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!query.trim()) {
      setError("Введите название книги или автора.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");
    setBooks([]);
    setSearched(false);

    try {
      const response = await fetch("/api/reference/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query: query.trim(),
          limit: 10,
        }),
      });

      const data: SearchResponse = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Не удалось выполнить поиск.");
      }

      setBooks(data.books ?? []);
      setSearched(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Произошла ошибка поиска."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd(book: ExternalBook, key: string) {
    setAdding(key);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/books/add", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: book.title,
          author: book.author,
          year: book.year,
          isbn: book.isbn,
          description: "",
          external_id: book.external_id,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Не удалось добавить книгу.");
      }

      setAddedBooks((previous) => [...previous, key]);
      setMessage(`Книга «${book.title}» добавлена в каталог.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ошибка добавления книги."
      );
    } finally {
      setAdding(null);
    }
  }

  return (
    <main className="page-content">
      <div className="page-heading">
        <div>
          <div className="page-eyebrow">BOOKWISE / REFERENCE</div>
          <h1>Внешний каталог</h1>
          <p>
            Ищите книги во внешней библиотечной базе и добавляйте
            их в свой каталог.
          </p>
        </div>
      </div>

      <section className="catalog-toolbar">
        <form onSubmit={handleSearch} className="reference-search">
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Название книги или автор..."
            maxLength={200}
          />

          <button type="submit" disabled={loading}>
            {loading ? "Поиск..." : "Найти книги"}
          </button>
        </form>
      </section>

      {error && (
        <div className="catalog-message catalog-error">
          {error}
        </div>
      )}

      {message && (
        <div className="catalog-message">
          {message}
        </div>
      )}

      {loading && (
        <div className="catalog-message">
          Ищем книги во внешнем каталоге...
        </div>
      )}

      {!loading && searched && (
        <section className="reference-results">
          <div className="catalog-subtitle">
            Найдено книг: {books.length}
          </div>

          {books.length === 0 ? (
            <div className="catalog-message">
              По вашему запросу ничего не найдено.
            </div>
          ) : (
            <div className="reference-grid">
              {books.map((book, index) => {
                const key =
                  book.external_id ?? `${book.title}-${book.author}-${index}`;

                const isAdded = addedBooks.includes(key);
                const isAdding = adding === key;

                return (
                  <article className="reference-card" key={key}>
                    <div className="reference-card-content">
                      <div className="reference-book-label">
                        ВНЕШНИЙ КАТАЛОГ
                      </div>

                      <h2>{book.title}</h2>

                      <p className="reference-author">
                        {book.author}
                      </p>

                      <div className="reference-meta">
                        {book.year && <span>Год: {book.year}</span>}
                        {book.edition_count !== null && (
                          <span>
                            Изданий: {book.edition_count}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="reference-add-button"
                        disabled={isAdded || isAdding || adding !== null}
                        onClick={() => handleAdd(book, key)}
                      >
                        {isAdded
                          ? "Добавлено"
                          : isAdding
                            ? "Добавление..."
                            : "Добавить в каталог"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {!searched && !loading && !error && (
        <div className="catalog-message">
          Введите название книги или автора, чтобы начать поиск.
        </div>
      )}
    </main>
  );
}
