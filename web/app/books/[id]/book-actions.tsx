"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Book } from "@/types";

interface BookActionsProps {
  book: Book;
}

interface ApiResponse {
  success?: boolean;
  message?: string;
  error?: string;
  confirmationToken?: string;
}

export default function BookActions({ book }: BookActionsProps) {
  const router = useRouter();

  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [year, setYear] = useState(
    book.year === null ? "" : String(book.year),
  );
  const [isbn, setIsbn] = useState(book.isbn ?? "");
  const [description, setDescription] = useState(
    book.description ?? "",
  );

  async function handleUpdate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!title.trim() || !author.trim()) {
      setError("Укажите название книги и автора.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`/api/books/${book.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          author,
          year: year.trim() === "" ? null : Number(year),
          isbn,
          description,
        }),
      });

      const data = (await response.json()) as ApiResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Не удалось обновить книгу.");
      }

      setEditing(false);
      setMessage("Изменения успешно сохранены.");
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Произошла ошибка.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      `Вы действительно хотите безвозвратно удалить книгу «${book.title}»?`,
    );

    if (!confirmed) {
      return;
    }

    setError("");
    setMessage("");
    setLoading(true);

    try {
      // Получаем токен только после подтверждения пользователем.
      const tokenResponse = await fetch(
        `/api/books/${book.id}/delete-token`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ confirmed: true }),
        },
      );

      const tokenData = (await tokenResponse.json()) as ApiResponse;

      if (
        !tokenResponse.ok ||
        !tokenData.success ||
        typeof tokenData.confirmationToken !== "string"
      ) {
        throw new Error(
          tokenData.error || "Не удалось подтвердить удаление.",
        );
      }

      // Удаляем книгу с обязательным токеном.
      const response = await fetch(`/api/books/${book.id}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          confirmationToken: tokenData.confirmationToken,
        }),
      });

      const data = (await response.json()) as ApiResponse;

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Не удалось удалить книгу.");
      }

      router.push("/books");
      router.refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Произошла ошибка.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="book-management">
      {error && (
        <div className="book-management-alert book-management-error">
          {error}
        </div>
      )}

      {message && (
        <div className="book-management-alert book-management-success">
          {message}
        </div>
      )}

      {editing ? (
        <form className="book-edit-form" onSubmit={handleUpdate}>
          <h2>Редактирование книги</h2>

          <label>
            Название книги *
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={300}
              required
            />
          </label>

          <label>
            Автор *
            <input
              type="text"
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              maxLength={200}
              required
            />
          </label>

          <label>
            Год издания
            <input
              type="number"
              value={year}
              onChange={(event) => setYear(event.target.value)}
              min="0"
              max="2100"
            />
          </label>

          <label>
            ISBN
            <input
              type="text"
              value={isbn}
              onChange={(event) => setIsbn(event.target.value)}
              maxLength={30}
            />
          </label>

          <label>
            Описание
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={5000}
              rows={5}
            />
          </label>

          <div className="book-management-actions">
            <button
              type="button"
              className="book-cancel-button"
              onClick={() => {
                setEditing(false);
                setError("");
              }}
              disabled={loading}
            >
              Отмена
            </button>

            <button
              type="submit"
              className="book-save-button"
              disabled={loading}
            >
              {loading ? "Сохранение..." : "Сохранить изменения"}
            </button>
          </div>
        </form>
      ) : (
        <div className="book-management-actions">
          <button
            type="button"
            className="book-edit-button"
            onClick={() => {
              setEditing(true);
              setError("");
              setMessage("");
            }}
            disabled={loading}
          >
            Редактировать
          </button>

          <button
            type="button"
            className="book-delete-button"
            onClick={handleDelete}
            disabled={loading}
          >
            {loading ? "Удаление..." : "Удалить книгу"}
          </button>
        </div>
      )}
    </div>
  );
}