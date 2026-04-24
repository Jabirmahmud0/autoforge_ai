import os
import certifi
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()
url = os.environ.get("MONGO_URL")
db_name = os.environ.get("DB_NAME")

print(f"Python Version: {os.sys.version}")
print(f"Pymongo Version: {os.sys.modules.get('pymongo').__version__ if 'pymongo' in os.sys.modules else 'Unknown'}")
print(f"Testing connection to DB: {db_name}")

try:
    ca = certifi.where()
    client = MongoClient(
        url, 
        tls=True,
        tlsCAFile=ca, 
        serverSelectionTimeoutMS=10000
    )
    
    # Try to access the database
    db = client[db_name]
    print("Attempting admin command 'ping'...")
    client.admin.command('ping')
    print("SUCCESS: Pinged your deployment. You successfully connected to MongoDB!")
    
    # Try a simple find_one
    print("Testing find_one on 'prompts' collection...")
    doc = db.prompts.find_one()
    print(f"SUCCESS: find_one result: {doc}")

except Exception as e:
    print(f"FAILURE: Connection failed: {type(e).__name__}: {e}")
    import traceback
    traceback.print_exc()
