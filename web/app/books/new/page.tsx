"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useState } from "react";

interface FormData {
  title: string;
  author: string;
  year: string;
  isbn: string;
  description: string;
}

const initialForm: FormData = {
  title: "",
  author: "",
  year: "",
  isbn: "",
  description: "",
};

export default function NewBookPage() {
  const [form, setForm] = useState<FormData>(initialForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  function updateField(field: keyof FormData, value: string) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError(null);
    setSuccess(false);
    setLoading(true);

    try {
      const response = await fetch("/api/books/add", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: form.title,
          author: form.author,
          year: form.year.trim() ? Number(form.year) : null,
          isbn: form.isbn.trim() || null,
          description: form.description.trim() || null,
        }),
      });

      const data: {
        success: boolean;
        message?: string;
        error?: string;
      } = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Не удалось добавить книгу.");
      }

      setSuccess(true);
      setForm(initialForm);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Произошла неизвестная ошибка.",
      );
    } finally {
      setLoading(false);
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

          <Link href="/books" className="nav-link">
            <span className="nav-symbol">▤</span>
            Каталог книг
          </Link>

          <Link href="/books/new" className="nav-link active">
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
            Рабочая панель / Добавить книгу
          </div>
          <div className="user-avatar">B</div>
        </header>

        <div className="content">
          <div className="eyebrow">Библиотека</div>
          <h1 className="page-title">Добавить книгу</h1>

          <p className="page-description">
            Заполните информацию о книге. Она будет сохранена
            в локальном каталоге BookWise.
          </p>

          <div className="book-form-card">
            <div className="book-form-heading">
              <h2>Информация о книге</h2>
              <p>Поля со звёздочкой обязательны для заполнения.</p>
            </div>

            {success && (
              <div className="form-alert form-alert-success">
                Книга успешно добавлена в библиотеку.
                <div>
                  <Link href="/books">Перейти в каталог →</Link>
                </div>
              </div>
            )}

            {error && (
              <div className="form-alert form-alert-error">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="book-form">
              <div className="form-field">
                <label htmlFor="title">Название книги *</label>
                <input
                  id="title"
                  type="text"
                  required
                  maxLength={300}
                  placeholder="Например, Мастер и Маргарита"
                  value={form.title}
                  onChange={(event) =>
                    updateField("title", event.target.value)
                  }
                />
              </div>

              <div className="form-field">
                <label htmlFor="author">Автор *</label>
                <input
                  id="author"
                  type="text"
                  required
                  maxLength={200}
                  placeholder="Например, Михаил Булгаков"
                  value={form.author}
                  onChange={(event) =>
                    updateField("author", event.target.value)
                  }
                />
              </div>

              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="year">Год издания</label>
                  <input
                    id="year"
                    type="number"
                    min={0}
                    max={2100}
                    step={1}
                    placeholder="Например, 1967"
                    value={form.year}
                    onChange={(event) =>
                      updateField("year", event.target.value)
                    }
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="isbn">ISBN</label>
                  <input
                    id="isbn"
                    type="text"
                    maxLength={30}
                    placeholder="ISBN книги"
                    value={form.isbn}
                    onChange={(event) =>
                      updateField("isbn", event.target.value)
                    }
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="description">Описание</label>
                <textarea
                  id="description"
                  rows={5}
                  maxLength={5000}
                  placeholder="Краткое описание книги..."
                  value={form.description}
                  onChange={(event) =>
                    updateField("description", event.target.value)
                  }
                />
                <div className="form-hint">
                  {form.description.length} / 5000 символов
                </div>
              </div>

              <div className="form-actions">
                <Link href="/books" className="secondary-button">
                  Отмена
                </Link>

                <button
                  type="submit"
                  className="form-submit-button"
                  disabled={loading}
                >
                  {loading ? "Сохранение..." : "Сохранить книгу"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
