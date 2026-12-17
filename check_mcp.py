import asyncio
import os
import sys

sys.path.insert(0, "mcp-server")

from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client, httpx2

async def main():
    async with httpx2.AsyncClient(
        headers={"Authorization": f"Bearer {os.environ['BOOKWISE_MCP_TOKEN']}"}
    ) as http_client:
        async with streamable_http_client(
            "http://127.0.0.1:8000/mcp",
            http_client=http_client
        ) as (read_stream, write_stream):
            async with ClientSession(read_stream, write_stream) as session:
                await session.initialize()
    
                resources = await session.list_resources()
                templates = await session.list_resource_templates()
                prompts = await session.list_prompts()
    
                print("\nRESOURCES:")
                for item in resources.resources:
                    print(item.uri)
    
                print("\nRESOURCE TEMPLATES:")
                for item in templates.resourceTemplates:
                    print(item.uriTemplate)
    
                print("\nPROMPTS:")
                for item in prompts.prompts:
                    print(item.name, "-", item.description)
    
                print("\nBOOK RESOURCE TEST:")
                book = await session.read_resource("books://8")
                for item in book.contents:
                    print((item.text or "")[:500])
    
                print("\nPROMPT TEST:")
                if prompts.prompts:
                    prompt = await session.get_prompt(
                        prompts.prompts[0].name,
                        arguments={"theme": "русская классическая литература"}
                    )
                    for message in prompt.messages:
                        content = message.content
                        print(getattr(content, "text", str(content))[:1000])

asyncio.run(main())