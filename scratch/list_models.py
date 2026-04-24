import os
from google import genai
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent.parent / "backend"
load_dotenv(ROOT_DIR / ".env")

api_key = os.environ.get("GOOGLE_API_KEY", os.environ.get("GEMINI_API_KEY", os.environ.get("AUTOFORGE_LLM_KEY", "")))
client = genai.Client(api_key=api_key)

try:
    print("Listing models...")
    for model in client.models.list():
        print(f"Model: {model.name}")
except Exception as e:
    print(f"Error: {e}")
