"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import {
  lastAssistantMessageIsCompleteWithApprovalResponses,
  type UIMessage,
} from "ai";

const SUGGESTIONS = [
  "Найди книгу «1984»",
  "Покажи каталог библиотеки",
  "Посоветуй интересную книгу",
  "Покажи статистику библиотеки",
];

function getMessageText(message: UIMessage): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");
}

export default function ChatPage() {
  const [input, setInput] = useState("");

  const {
    messages,
    sendMessage,
    status,
    error,
    stop,
    addToolApprovalResponse,
  } = useChat({
    sendAutomaticallyWhen:
      lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  const loading = status === "submitted" || status === "streaming";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const text = input.trim();

    if (!text || loading) return;

    setInput("");
    await sendMessage({ text });
  }

  function handleSuggestion(text: string) {
    if (loading) return;

    void sendMessage({ text });
  }

  return (
    <main className="chat-page">
      <section className="chat-container">
        <header className="chat-header">
          <div>
            <h1>ИИ-помощник BookWise</h1>
            <p>Ваш персональный помощник библиотеки</p>
          </div>

          <span className="chat-status">
            <span className="status-dot" />
            {loading ? "Обрабатывает запрос" : "Онлайн"}
          </span>
        </header>

        <div className="chat-messages">
          {messages.length === 0 && (
            <div className="chat-message assistant-message">
              <div className="message-author">BookWise AI</div>
              <div className="message-content">
                Привет! Я — ИИ-помощник библиотеки BookWise. 📚
                {"\n\n"}
                Помогу найти книги, изучить каталог, получить
                статистику, добавить книги и подобрать интересное чтение.
              </div>
            </div>
          )}

          {messages.map((message) => (
            <div
              key={message.id}
              className={`chat-message ${
                message.role === "user"
                  ? "user-message"
                  : "assistant-message"
              }`}
            >
              <div className="message-author">
                {message.role === "user" ? "Вы" : "BookWise AI"}
              </div>

              {getMessageText(message) && (
                <div className="message-content">
                  {getMessageText(message)}
                </div>
              )}

              {message.parts.map((part, index) => {
                if (
                  !part.type.startsWith("tool-") &&
                  part.type !== "dynamic-tool"
                ) {
                  return null;
                }

                const toolPart = part as typeof part & {
                  state?: string;
                  approval?: { id: string };
                };

                if (
                  toolPart.state !== "approval-requested" ||
                  !toolPart.approval
                ) {
                  return null;
                }

                return (
                  <div
                    key={`${message.id}-approval-${index}`}
                    style={{
                      marginTop: "12px",
                      padding: "14px",
                      border: "1px solid var(--border, #dedee8)",
                      borderRadius: "12px",
                    }}
                  >
                    <strong>Подтверждение действия</strong>

                    <p style={{ margin: "8px 0" }}>
                      ИИ-помощник запрашивает разрешение на изменение
                      каталога библиотеки. Продолжить?
                    </p>

                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "10px",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          void addToolApprovalResponse({
                            id: toolPart.approval!.id,
                            approved: true,
                          })
                        }
                      >
                        Подтвердить
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void addToolApprovalResponse({
                            id: toolPart.approval!.id,
                            approved: false,
                          })
                        }
                      >
                        Отклонить
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}

          {loading && (
            <div className="chat-message assistant-message">
              <div className="message-author">BookWise AI</div>
              <div className="message-content">
                {status === "submitted"
                  ? "Подключаюсь к помощнику..."
                  : "Формирую ответ..."}
              </div>
            </div>
          )}
        </div>

        {messages.length === 0 && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "8px",
              padding: "12px 0",
            }}
          >
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={loading}
                onClick={() => handleSuggestion(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="chat-error">
            Не удалось получить ответ. Проверьте подключение
            к Ollama и MCP-серверу.
          </div>
        )}

        <form className="chat-form" onSubmit={handleSubmit}>
          <input
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Напишите сообщение..."
            disabled={loading}
            maxLength={4000}
          />

          {loading ? (
            <button type="button" onClick={() => stop()}>
              Остановить
            </button>
          ) : (
            <button type="submit" disabled={!input.trim()}>
              Отправить
            </button>
          )}
        </form>
      </section>
    </main>
  );
}
