import { NextResponse } from "next/server";
import { withMcpClient } from "@/lib/mcp";
import { verifyDeleteConfirmationToken } from "@/lib/deletion-confirmation";

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

function parseBookId(id: string): number | null {
  if (!/^[1-9]\d*$/.test(id)) {
    return null;
  }

  const bookId = Number(id);

  return Number.isSafeInteger(bookId) ? bookId : null;
}

function getTextError(result: unknown): string {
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

// PATCH /api/books/[id]
export async function PATCH(
  request: Request,
  context: RouteContext,
) {
  try {
    const { id } = await context.params;
    const bookId = parseBookId(id);

    if (bookId === null) {
      return NextResponse.json(
        { success: false, error: "Invalid book ID." },
        { status: 400 },
      );
    }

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

    const result = await withMcpClient((client) =>
      client.callTool({
        name: "update_book",
        arguments: {
          book_id: bookId,
          title,
          author,
          year,
          isbn,
          description,
        },
      }),
    );

    if (result.isError) {
      return NextResponse.json(
        {
          success: false,
          error:
            getTextError(result) ||
            "MCP could not update the book.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Book successfully updated.",
      result: result.content,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to update book.";

    return NextResponse.json(
      { success: false, error: message },
      { status: 503 },
    );
  }
}

// DELETE /api/books/[id]
export async function DELETE(
  request: Request,
  context: RouteContext,
) {
  try {
    const { id } = await context.params;
    const bookId = parseBookId(id);

    if (bookId === null) {
      return NextResponse.json(
        { success: false, error: "Invalid book ID." },
        { status: 400 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Confirmation token is required." },
        { status: 400 },
      );
    }

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid confirmation data." },
        { status: 400 },
      );
    }

    const confirmationToken = (
      body as Record<string, unknown>
    ).confirmationToken;

    if (
      typeof confirmationToken !== "string" ||
      !verifyDeleteConfirmationToken(
        confirmationToken,
        bookId,
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid or expired deletion confirmation.",
        },
        { status: 403 },
      );
    }

    const result = await withMcpClient((client) =>
      client.callTool({
        name: "delete_book",
        arguments: {
          book_id: bookId,
          confirm: true,
        },
      }),
    );

    if (result.isError) {
      return NextResponse.json(
        {
          success: false,
          error:
            getTextError(result) ||
            "MCP could not delete the book.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Book successfully deleted.",
      result: result.content,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to delete book.";

    return NextResponse.json(
      { success: false, error: message },
      { status: 503 },
    );
  }
}
