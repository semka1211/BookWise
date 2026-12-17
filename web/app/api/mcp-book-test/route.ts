import { NextResponse } from "next/server";
import { withMcpClient } from "@/lib/mcp";

export async function GET() {
  try {
    const data = await withMcpClient(async (client) => {
      const result = await client.readResource({
        uri: "books://8",
      });

      return result.contents;
    });

    return NextResponse.json({
      success: true,
      book: data,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Неизвестная ошибка";

    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 503 },
    );
  }
}