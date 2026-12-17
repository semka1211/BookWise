import BookActions from "./book-actions";
import Link from "next/link";
import { getBookById } from "@/lib/mcp";

export const dynamic = "force-dynamic";

interface BookPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function BookPage({ params }: BookPageProps) {
  const { id } = await params;
  const bookId = Number(id);

  let book = null;
  let error: string | null = null;

  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(bookId)) {
    error = "Invalid book ID.";
  } else {
    try {
      book = await getBookById(bookId);
    } catch (e) {
      error =
        e instanceof Error ? e.message : "Unable to load book.";
    }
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
          <div className="topbar-title">
            Рабочая панель / Каталог книг / Информация о книге
          </div>
          <div className="user-avatar">B</div>
        </header>

        <div className="content">
          <div className="eyebrow">Библиотека</div>

          <Link href="/books" className="book-back-link">
            ← Вернуться в каталог
          </Link>

          {error ? (
            <section className="catalog-message catalog-error">
              <div className="catalog-message-icon">!</div>
              <h1>Не удалось загрузить книгу</h1>
              <p>{error}</p>
              <Link href="/books" className="catalog-add-button">
                Вернуться в каталог
              </Link>
            </section>
          ) : book ? (
            <section className="book-detail">
              <div className="book-detail-header">
                <div>
                  <div className="eyebrow">Информация о книге</div>
                  <h1 className="page-title">{book.title}</h1>
                  <p className="page-description">{book.author}</p>
                </div>

                <div className="book-detail-id">
                  ID: {book.id}
                </div>
              </div>

              <div className="book-detail-grid">
                <div className="book-detail-item">
                  <span>Автор</span>
                  <strong>{book.author}</strong>
                </div>

                <div className="book-detail-item">
                  <span>Год издания</span>
                  <strong>{book.year ?? "Не указан"}</strong>
                </div>

                <div className="book-detail-item">
                  <span>ISBN</span>
                  <strong>{book.isbn || "Не указан"}</strong>
                </div>

                <div className="book-detail-item">
                  <span>Внешний ID</span>
                  <strong>{book.external_id || "Не указан"}</strong>
                </div>

                <div className="book-detail-item book-detail-description">
                  <span>Описание</span>
                  <p>{book.description || "Описание отсутствует."}</p>
                </div>

                <div className="book-detail-item">
                  <span>Дата добавления</span>
                  <strong>
                    {new Date(book.created_at).toLocaleString("ru-RU")}
                  </strong>
                </div>

                <div className="book-detail-item">
                  <span>Последнее обновление</span>
                  <strong>
                    {new Date(book.updated_at).toLocaleString("ru-RU")}
                  </strong>
                </div>
              </div>

              <div className="book-detail-actions">
  <Link href="/books" className="catalog-add-button">
    Назад к каталогу
  </Link>

  <BookActions book={book} />
</div>
            </section>
          ) : null}
        </div>
      </main>
    </div>
  );
}
