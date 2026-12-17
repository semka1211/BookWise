
import asyncio
import httpx2
import json

URL = "https://mocks.academy.sharapov.biz/openlibrary/search.json"


async def main():
    tests = [
        {"q": "1984"},
        {"title": "1984"},
        {"author": "Джордж Оруэлл"},
        {"q": "Оруэлл"},
        {"q": "Мастер и Маргарита"},
        {"q": "Преступление и наказание"},
    ]

    async with httpx2.AsyncClient(
        timeout=20,
        headers={"User-Agent": "BookWise/1.0"},
        trust_env=False,
    ) as client:

        for params in tests:
            print("\n" + "=" * 50)
            print("Запрос:", params)

            try:
                response = await client.get(URL, params=params)
                print("HTTP:", response.status_code)

                data = response.json()
                print(
                    json.dumps(
                        data,
                        ensure_ascii=False,
                        indent=2,
                    )[:2000]
                )

            except Exception as error:
                print("Ошибка:", repr(error))


if __name__ == "__main__":
    asyncio.run(main())
