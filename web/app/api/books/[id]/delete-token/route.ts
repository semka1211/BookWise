import { NextRequest, NextResponse } from "next/server";
import { createDeleteConfirmationToken } from "@/lib/deletion-confirmation";

export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: NextRequest,
  { params }: RouteContext,
) {
  try {
    const { id } = await params;
    const bookId = Number(id);

    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(bookId)) {
      return NextResponse.json(
        { success: false, error: "Некорректный ID книги." },
        { status: 400 },
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Некорректный JSON." },
        { status: 400 },
      );
    }

    if (
      typeof body !== "object" ||
      body === null ||
      !("confirmed" in body) ||
      body.confirmed !== true
    ) {
      return NextResponse.json(
        { success: false, error: "Необходимо подтвердить удаление." },
        { status: 400 },
      );
    }

    const confirmationToken = createDeleteConfirmationToken(bookId);

    return NextResponse.json({
      success: true,
      confirmationToken,
    });
  } catch (error) {
    console.error("Delete confirmation error:", error);

    return NextResponse.json(
      { success: false, error: "Не удалось подготовить удаление." },
      { status: 500 },
    );
  }
}