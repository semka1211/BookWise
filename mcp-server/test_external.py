
import asyncio
import os
import httpx2

from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client


SERVER_URL = "http://127.0.0.1:8000/mcp"


async def main():
    token = os.getenv("BOOKWISE_MCP_TOKEN")

    if not token:
        raise RuntimeError("Не задан BOOKWISE_MCP_TOKEN.")

    async with httpx2.AsyncClient(
        headers={"Authorization": f"Bearer {token}"},
        timeout=30,
        trust_env=False,
    ) as client:

        async with streamable_http_client(
            SERVER_URL,
            http_client=client,
        ) as (read_stream, write_stream):

            async with ClientSession(
                read_stream,
                write_stream,
            ) as session:

                await session.initialize()

                print("=" * 55)
                print("BOOKWISE — ПРОВЕРКА ВНЕШНЕГО API")
                print("=" * 55)

                print("\nПоиск книг: 1984")

                result = await session.call_tool(
                    "search_external_books",
                    {
                        "query": "1984",
                        "limit": 5,
                    },
                )

                print("\nОтвет MCP:")

                print(result)

                if result.is_error:
                    print("\n[ОШИБКА] Внешний поиск не выполнен.")
                else:
                    print("\n[OK] Внешний поиск выполнен.")


if __name__ == "__main__":
    asyncio.run(main())
