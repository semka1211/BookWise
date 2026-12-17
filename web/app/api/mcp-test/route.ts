
import { NextResponse } from "next/server";
import { withMcpClient } from "@/lib/mcp";

export async function GET() {
  try {
    const tools = await withMcpClient(async (client) => {
      const result = await client.listTools();
      return result.tools;
    });

    return NextResponse.json({
      success: true,
      message: "РџРѕРґРєР»СЋС‡РµРЅРёРµ Рє MCP-СЃРµСЂРІРµСЂСѓ СѓСЃРїРµС€РЅРѕ.",
      toolsCount: tools.length,
      tools: tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
      })),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "РќРµРёР·РІРµСЃС‚РЅР°СЏ РѕС€РёР±РєР°";

    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 503 },
    );
  }
}
