import { NextResponse } from "next/server";
import { withMcpClient } from "@/lib/mcp";

export async function GET() {
  try {
    const data = await withMcpClient(async (client) => {
      return await client.getPrompt({
        name: "book_search_prompt",
        arguments: {
          theme: "Классическая русская литература",
        },
      });
    });

    return NextResponse.json({
      success: true,
      prompt: data,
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