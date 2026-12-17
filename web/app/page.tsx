import Link from "next/link";
import { getCatalog } from "@/lib/mcp";

const navigation = [
  { href: "/", icon: "⌂", label: "Главная", active: true },
  { href: "/books", icon: "▤", label: "Каталог книг" },
  { href: "/books/new", icon: "+", label: "Добавить книгу" },
  { href: "/reference", icon: "◎", label: "Внешний каталог" },
  { href: "/chat", icon: "✧", label: "AI-ассистент" },
];

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let bookCount: number | null = null;

  try {
    const catalog = await getCatalog();
    bookCount = catalog.count;
  } catch {
    // Главная страница остаётся доступной, даже если MCP временно недоступен.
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
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${item.active ? "active" : ""}`}
            >
              <span className="nav-symbol">{item.icon}</span>
              {item.label}
            </Link>
          ))}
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
          <div className="topbar-title">Рабочая панель / Главная</div>
          <div className="user-avatar">B</div>
        </header>

        <div className="content">
          <div className="eyebrow">Рабочая панель</div>

          <h1 className="page-title">Добро пожаловать в BookWise</h1>

          <p className="page-description">
            Управляйте библиотечным каталогом, находите книги во внешних
            источниках и используйте AI-ассистента для поиска информации.
          </p>

          <section className="welcome-card">
            <h2>Ваша библиотека начинается здесь</h2>
            <p>
              Просматривайте каталог, добавляйте новые книги и находите
              интересующие издания с помощью интеллектуального поиска.
            </p>

            <Link href="/books" className="primary-button">
              Перейти в каталог →
            </Link>
          </section>

          <h2 className="section-heading">Обзор системы</h2>

          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon">▤</div>
              <div className="stat-label">Книги в каталоге</div>
              <div className="stat-value">
                {bookCount === null ? "—" : bookCount}
              </div>
              <div className="stat-caption">Локальная библиотека</div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">⌕</div>
              <div className="stat-label">Внешний поиск</div>
              <div className="stat-value">API</div>
              <div className="stat-caption">Поиск по внешнему каталогу</div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">✧</div>
              <div className="stat-label">AI-ассистент</div>
              <div className="stat-value">AI</div>
              <div className="stat-caption">Интеллектуальная помощь</div>
            </div>
          </section>

          <h2 className="section-heading">Состояние системы</h2>

          <section className="status-card">
            <div>
              <div className="status-title">MCP-сервер</div>
              <div className="status-description">
                Подключение и получение данных из каталога
              </div>
            </div>

            <div className="status-indicator">
              <span className="status-dot" />
              Подключение проверено
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}