
import asyncio
import httpx2

BASE_URL = "https://mocks.academy.sharapov.biz/openlibrary"


async def main():
    async with httpx2.AsyncClient(
        timeout=5,
        trust_env=False,
        headers={"User-Agent": "BookWise/1.0"},
    ) as client:

        tests = [
            ("HTTP 503", f"{BASE_URL}/_fault/503/search.json?q=1984"),
            ("HTTP 429", f"{BASE_URL}/_fault/429-2/search.json?q=1984"),
        ]

        for name, url in tests:
            print("\n" + "=" * 50)
            print(name)

            try:
                response = await client.get(url)

                print("HTTP:", response.status_code)
                print("Retry-After:", response.headers.get("Retry-After"))
                print("Ответ:", response.text[:500])

            except httpx2.RequestError as error:
                print("[ОШИБКА СЕТИ]", repr(error))


if __name__ == "__main__":
    asyncio.run(main())
