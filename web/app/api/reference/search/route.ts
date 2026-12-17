
import { NextResponse } from "next/server";
import { withMcpClient } from "@/lib/mcp";

interface ExternalBook {
  external_id: string | null;
  title: string;
  author: string;
  year: number | null;
  isbn: string | null;
  edition_count: number | null;
  cover_id: number | null;
}

interface SearchResult {
  query: string;
  count: number;
  books: ExternalBook[];
  source: string;
}

function getTextContent(result: unknown): string {
  if (typeof result !== "object" || result === null) {
    return "";
  }

  const content = (result as Record<string, unknown>).content;

  if (!Array.isArray(content)) {
    return "";
  }

  return content
    .filter(
      (item): item is { type: string; text?: string } =>
        typeof item === "object" &&
        item !== null &&
        "type" in item &&
        typeof item.type === "string",
    )
    .filter((item) => item.type === "text")
    .map((item) => item.text ?? "")
    .join("\n");
}

export async function POST(request: Request) {
  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid JSON request." },
        { status: 400 },
      );
    }

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid request." },
        { status: 400 },
      );
    }

    const data = body as Record<string, unknown>;

    const query =
      typeof data.query === "string" ? data.query.trim() : "";

    if (!query || query.length > 200) {
      return NextResponse.json(
        {
          success: false,
          error: "Query must contain 1-200 characters.",
        },
        { status: 400 },
      );
    }

    const limit =
      typeof data.limit === "number" &&
      Number.isInteger(data.limit) &&
      data.limit >= 1 &&
      data.limit <= 20
        ? data.limit
        : 10;

    const result = await withMcpClient((client) =>
      client.callTool({
        name: "search_external_books",
        arguments: { query, limit },
      }),
    );

    if (result.isError) {
      const errorText = getTextContent(result);

      throw new Error(errorText || "External search failed.");
    }

    const structuredContent: unknown = result.structuredContent;

    let searchResult: SearchResult;

    if (
      typeof structuredContent === "object" &&
      structuredContent !== null
    ) {
      searchResult = structuredContent as SearchResult;
    } else {
      const responseText = getTextContent(result);

      if (!responseText) {
        throw new Error("Empty response from external catalog.");
      }

      searchResult = JSON.parse(responseText) as SearchResult;
    }

    if (
      typeof searchResult.query !== "string" ||
      typeof searchResult.count !== "number" ||
      !Array.isArray(searchResult.books) ||
      typeof searchResult.source !== "string"
    ) {
      throw new Error("Invalid response from external catalog.");
    }

    return NextResponse.json({
      success: true,
      ...searchResult,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "External search failed.";

    return NextResponse.json(
      { success: false, error: message },
      { status: 503 },
    );
  }
}
