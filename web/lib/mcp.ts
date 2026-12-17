import "server-only";

import { experimental_createMCPClient } from "@ai-sdk/mcp";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Book, CatalogResponse } from "@/types";

const MCP_URL = process.env.MCP_SERVER_URL;
const MCP_TOKEN = process.env.BOOKWISE_MCP_TOKEN;

function getMcpConfig() {
  if (!MCP_URL) {
    throw new Error("MCP_SERVER_URL is not configured in .env.local");
  }

  if (!MCP_TOKEN) {
    throw new Error("BOOKWISE_MCP_TOKEN is not configured in .env.local");
  }

  return {
    url: new URL(MCP_URL),
    token: MCP_TOKEN,
  };
}

/**
 * MCP client for AI SDK streaming chat.
 */
export async function createAiSdkMcpClient() {
  const config = getMcpConfig();

  try {
    return await experimental_createMCPClient({
      transport: {
        type: "http",
        url: config.url.toString(),
        headers: {
          Authorization: `Bearer ${config.token}`,
        },
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error";

    throw new Error(`AI SDK MCP connection error: ${message}`);
  }
}

/**
 * MCP client for existing application routes.
 */
export async function withMcpClient<T>(
  callback: (client: Client) => Promise<T>,
): Promise<T> {
  const config = getMcpConfig();

  const client = new Client({
    name: "bookwise-web",
    version: "1.0.0",
  });

  const transport = new StreamableHTTPClientTransport(config.url, {
    requestInit: {
      headers: {
        Authorization: `Bearer ${config.token}`,
      },
    },
  });

  try {
    await client.connect(transport);
    return await callback(client);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error";

    throw new Error(`MCP connection error: ${message}`);
  } finally {
    try {
      await client.close();
    } catch {
      // The connection may already be closed.
    }
  }
}

function isBook(value: unknown): value is Book {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const book = value as Record<string, unknown>;

  return (
    typeof book.id === "number" &&
    typeof book.title === "string" &&
    typeof book.author === "string" &&
    (typeof book.year === "number" || book.year === null) &&
    (typeof book.isbn === "string" || book.isbn === null) &&
    (typeof book.description === "string" ||
      book.description === null) &&
    (typeof book.external_id === "string" ||
      book.external_id === null) &&
    typeof book.created_at === "string" &&
    typeof book.updated_at === "string"
  );
}

export async function getCatalog(
  search = "",
  limit = 500,
  offset = 0,
): Promise<CatalogResponse> {
  const normalizedSearch = search.trim();

  if (normalizedSearch.length > 200) {
    throw new Error("Search query is too long.");
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
    throw new Error("Invalid catalog limit.");
  }

  if (!Number.isInteger(offset) || offset < 0) {
    throw new Error("Invalid catalog offset.");
  }

  return withMcpClient(async (client) => {
    const result = await client.callTool({
      name: "list_books",
      arguments: {
        search: normalizedSearch,
        limit,
        offset,
      },
    });

    if (result.isError) {
      throw new Error("MCP failed to load the book catalog.");
    }

    let parsed: unknown = result.structuredContent;

    if (parsed === undefined) {
      const content = result.content;

      if (!Array.isArray(content)) {
        throw new Error("MCP returned invalid catalog content.");
      }

      const textContent = content.find(
        (item: unknown) =>
          typeof item === "object" &&
          item !== null &&
          "type" in item &&
          item.type === "text" &&
          "text" in item &&
          typeof item.text === "string",
      );

      if (
        !textContent ||
        typeof textContent !== "object" ||
        !("text" in textContent) ||
        typeof textContent.text !== "string"
      ) {
        throw new Error("MCP returned no catalog content.");
      }

      try {
        parsed = JSON.parse(textContent.text);
      } catch {
        throw new Error("Unable to parse catalog JSON.");
      }
    }

    if (typeof parsed !== "object" || parsed === null) {
      throw new Error("MCP returned an invalid catalog.");
    }

    const data = parsed as Record<string, unknown>;

    if (
      !Array.isArray(data.books) ||
      !data.books.every(isBook)
    ) {
      throw new Error("Catalog structure does not match BookWise types.");
    }

    return {
      count:
        typeof data.count === "number"
          ? data.count
          : data.books.length,
      books: data.books,
    };
  });
}

export async function getBookById(bookId: number): Promise<Book> {
  if (!Number.isSafeInteger(bookId) || bookId <= 0) {
    throw new Error("Invalid book ID.");
  }

  return withMcpClient(async (client) => {
    const result = await client.readResource({
      uri: `books://${bookId}`,
    });

    const content = result.contents.find(
      (item) => "text" in item && typeof item.text === "string",
    );

    if (!content || !("text" in content)) {
      throw new Error("MCP returned no book data.");
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(content.text);
    } catch {
      throw new Error("Unable to parse book data.");
    }

    if (!isBook(parsed)) {
      throw new Error("MCP returned invalid book data.");
    }

    if (parsed.id !== bookId) {
      throw new Error("Returned book ID does not match the requested ID.");
    }

    return parsed;
  });
}

export async function getMcpTools() {
  return withMcpClient(async (client) => {
    const result = await client.listTools();
    return result.tools;
  });
}

export async function getMcpResources() {
  return withMcpClient(async (client) => {
    const result = await client.listResources();
    return result.resources;
  });
}
