
import { NextResponse } from "next/server";
import { withMcpClient } from "@/lib/mcp";

interface AddBookRequest {
  [key: string]: unknown;
  title: string;
  author: string;
  year: number | null;
  isbn: string | null;
  description: string | null;
  external_id: string | null;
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
        { success: false, error: "Invalid book data." },
        { status: 400 },
      );
    }

    const data = body as Record<string, unknown>;

    const title =
      typeof data.title === "string" ? data.title.trim() : "";

    const author =
      typeof data.author === "string" ? data.author.trim() : "";

    if (!title || !author) {
      return NextResponse.json(
        { success: false, error: "Title and author are required." },
        { status: 400 },
      );
    }

    if (title.length > 300 || author.length > 200) {
      return NextResponse.json(
        { success: false, error: "Title or author is too long." },
        { status: 400 },
      );
    }

    let year: number | null = null;

    if (
      data.year !== null &&
      data.year !== undefined &&
      data.year !== ""
    ) {
      year = Number(data.year);

      if (!Number.isInteger(year) || year < 0 || year > 2100) {
        return NextResponse.json(
          { success: false, error: "Invalid publication year." },
          { status: 400 },
        );
      }
    }

    const isbn =
      typeof data.isbn === "string" && data.isbn.trim()
        ? data.isbn.trim()
        : null;

    const description =
      typeof data.description === "string" &&
      data.description.trim()
        ? data.description.trim()
        : null;

    const external_id =
      typeof data.external_id === "string" &&
      data.external_id.trim()
        ? data.external_id.trim()
        : null;

    if (isbn && isbn.length > 30) {
      return NextResponse.json(
        { success: false, error: "ISBN is too long." },
        { status: 400 },
      );
    }

    if (description && description.length > 5000) {
      return NextResponse.json(
        { success: false, error: "Description is too long." },
        { status: 400 },
      );
    }

    if (external_id && external_id.length > 200) {
      return NextResponse.json(
        { success: false, error: "External ID is too long." },
        { status: 400 },
      );
    }

    const book: AddBookRequest = {
      title,
      author,
      year,
      isbn,
      description,
      external_id,
    };

    const result = await withMcpClient((client) =>
      client.callTool({
        name: "add_book",
        arguments: book,
      }),
    );

    if (result.isError) {
      return NextResponse.json(
        {
          success: false,
          error:
            getTextContent(result) ||
            "MCP server could not add the book.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Book successfully added to the catalog.",
      result: result.content,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unknown error while adding the book.";

    return NextResponse.json(
      { success: false, error: message },
      { status: 503 },
    );
  }
}
