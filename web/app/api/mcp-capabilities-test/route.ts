import { NextResponse } from "next/server";
import { withMcpClient } from "@/lib/mcp";

export async function GET() {
  try {
    const data = await withMcpClient(async (client) => {
      const templates = await client.listResourceTemplates();
      const prompts = await client.listPrompts();

      return {
        templates: templates.resourceTemplates,
        prompts: prompts.prompts,
      };
    });

    return NextResponse.json({
      success: true,
      ...data,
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