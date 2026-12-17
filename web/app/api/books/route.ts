import { NextRequest, NextResponse } from "next/server";
import { getCatalog } from "@/lib/mcp";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;

    const search = searchParams.get("search") ?? "";

    const rawLimit = searchParams.get("limit");
    const rawOffset = searchParams.get("offset");

    const limit = rawLimit === null ? 500 : Number(rawLimit);
    const offset = rawOffset === null ? 0 : Number(rawOffset);

    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 500 ||
      !Number.isInteger(offset) ||
      offset < 0 ||
      search.length > 200
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid search or pagination parameters.",
        },
        { status: 400 },
      );
    }

    const catalog = await getCatalog(search, limit, offset);

    return NextResponse.json({
      success: true,
      ...catalog,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Не удалось загрузить каталог.";

    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 503 },
    );
  }
}