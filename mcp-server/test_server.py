
import asyncio
import httpx2


async def main():
    async with httpx2.AsyncClient(
        trust_env=False,
        timeout=5.0,
    ) as client:

        try:
            response = await client.get(
                "http://127.0.0.1:8000/"
            )

            print("STATUS:", response.status_code)
            print("BODY:", response.text[:1000])

        except Exception as error:
            print("ERROR:", type(error).__name__)
            print("DETAILS:", str(error))


if __name__ == "__main__":
    asyncio.run(main())
