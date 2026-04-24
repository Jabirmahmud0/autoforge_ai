import asyncio
import os
from google import genai
from google.genai import types
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent.parent / "backend"
load_dotenv(ROOT_DIR / ".env")

api_key = os.environ.get("GOOGLE_API_KEY", os.environ.get("GEMINI_API_KEY", os.environ.get("AUTOFORGE_LLM_KEY", "")))
client = genai.Client(api_key=api_key)

GEN_MODEL = "gemini-2.0-flash-lite"

async def test_gen():
    try:
        print(f"Testing model: {GEN_MODEL}")
        response = await client.aio.models.generate_content(
            model=GEN_MODEL,
            contents="Hello, who are you?",
            config=types.GenerateContentConfig(
                system_instruction="You are AutoForge.",
                safety_settings=[
                    types.SafetySetting(category="HARM_CATEGORY_HARASSMENT", threshold="BLOCK_NONE"),
                    types.SafetySetting(category="HARM_CATEGORY_HATE_SPEECH", threshold="BLOCK_NONE"),
                    types.SafetySetting(category="HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold="BLOCK_NONE"),
                    types.SafetySetting(category="HARM_CATEGORY_DANGEROUS_CONTENT", threshold="BLOCK_NONE"),
                ]
            ),
        )
        print(f"Success! Response: {response.text}")
    except Exception as e:
        print(f"Failed! Error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test_gen())
