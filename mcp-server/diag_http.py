
import asyncio
import os

import httpx2
from mcp.types import LATEST_PROTOCOL_VERSION


SERVER_URL = "http://127.0.0.1:8000/mcp"


async def main():
    token = os.getenv("BOOKWISE_MCP_TOKEN")

    if not token:
        print("ОШИБКА: BOOKWISE_MCP_TOKEN не задан.")
        return

    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
    }

    payload = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "initialize",
        "params": {
            "protocolVersion": LATEST_PROTOCOL_VERSION,
            "capabilities": {},
            "clientInfo": {
                "name": "BookWise-Diagnostic",
                "version": "1.0.0",
            },
        },
    }

    print("Отправляем запрос инициализации MCP...")
    print("Адрес:", SERVER_URL)
    print("Версия протокола:", LATEST_PROTOCOL_VERSION)

    try:
        async with httpx2.AsyncClient(
            timeout=30.0,
            trust_env=False,
        ) as client:

            response = await client.post(
                SERVER_URL,
                headers=headers,
                json=payload,
            )

            print("\n" + "=" * 50)
            print("HTTP STATUS:", response.status_code)
            print("=" * 50)

            print("\nЗАГОЛОВКИ ОТВЕТА:")

            for name, value in response.headers.items():
                if name.lower() not in ("authorization", "set-cookie"):
                    print(f"{name}: {value}")

            print("\nТЕЛО ОТВЕТА:")
            print(response.text[:10000])

    except Exception as exc:
        print("\nОШИБКА HTTP:")
        print("Тип:", type(exc).__name__)
        print("Сообщение:", str(exc))


if __name__ == "__main__":
    asyncio.run(main())
