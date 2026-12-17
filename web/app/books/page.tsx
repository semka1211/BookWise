import Link from "next/link";
import { getCatalog } from "@/lib/mcp";

export const dynamic = "force-dynamic";

export default async function BooksPage() {
  let catalog: Awaited<ReturnType<typeof getCatalog>> = {
    count: 0,
    books: [],
  };

  let error: string | null = null;

  try {
    catalog = await getCatalog();
  } catch (e) {
    error = e instanceof Error ? e.message : "Не удалось загрузить каталог.";
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <Link href="/" className="logo">
          <div className="logo-icon">B</div>
          <span className="logo-name">BookWise</span>
        </Link>

        <div className="nav-label">Рабочее пространство</div>

        <nav className="nav-list">
          <Link href="/" className="nav-link">
            <span className="nav-symbol">⌂</span>
            Главная
          </Link>
          <Link href="/books" className="nav-link active">
            <span className="nav-symbol">▤</span>
            Каталог книг
          </Link>
          <Link href="/books/new" className="nav-link">
            <span className="nav-symbol">+</span>
            Добавить книгу
          </Link>
          <Link href="/reference" className="nav-link">
            <span className="nav-symbol">◎</span>
            Внешний каталог
          </Link>
          <Link href="/chat" className="nav-link">
            <span className="nav-symbol">✧</span>
            AI-ассистент
          </Link>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            BookWise
            <br />
            Интеллектуальный библиотечный каталог
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-title">Рабочая панель / Каталог книг</div>
          <div className="user-avatar">B</div>
        </header>

        <div className="content">
          <div className="eyebrow">Библиотека</div>
          <h1 className="page-title">Каталог книг</h1>

          <p className="page-description">
            Просматривайте книги, сохранённые в локальной библиотеке BookWise.
          </p>

          <div className="catalog-toolbar">
            <div>
              <div className="catalog-count">
                Всего книг: <strong>{catalog.count}</strong>
              </div>
              <div className="catalog-subtitle">
                Данные получены из MCP-ресурса
              </div>
            </div>

            <Link href="/books/new" className="catalog-add-button">
              + Добавить книгу
            </Link>
          </div>

          {error ? (
            <section className="catalog-message catalog-error">
              <div className="catalog-message-icon">!</div>
              <h2>Не удалось загрузить каталог</h2>
              <p>{error}</p>
              <p>Проверьте, запущен ли MCP-сервер.</p>
            </section>
          ) : catalog.books.length === 0 ? (
            <section className="catalog-message">
              <div className="catalog-message-icon">▤</div>
              <h2>В библиотеке пока нет книг</h2>
              <p>
                Добавьте первую книгу, чтобы начать формировать свой каталог.
              </p>
              <Link href="/books/new" className="catalog-add-button">
                Добавить первую книгу
              </Link>
            </section>
          ) : (
            <div className="books-table-wrapper">
              <table className="books-table">
                <thead>
                  <tr>
                    <th>Название</th>
                    <th>Автор</th>
                    <th>Год</th>
                    <th>ISBN</th>
                  </tr>
                </thead>
                <tbody>
                  {catalog.books.map((book) => (
                    <tr key={book.id}>
                      <td>
                        <Link
                          href={`/books/${book.id}`}
                          className="book-title-link"
                        >
                          {book.title}
                        </Link>
                      </td>
                      <td>{book.author}</td>
                      <td>{book.year ?? "—"}</td>
                      <td>{book.isbn ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}