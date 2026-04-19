from fastapi import FastAPI, HTTPException, Depends
from databases import Database
from passlib.context import CryptContext
import jwt
import datetime
from models import MessageInput, MessagePayload, UserCreate, UserLogin, GenerateRequest
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi import Security
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timedelta
from jose import JWTError, jwt
from fastapi import HTTPException
from pydantic import BaseModel
from transformers import BertTokenizer, BertForSequenceClassification
import torch
import os
from pathlib import Path
from transformers import AutoTokenizer, AutoModelForSequenceClassification
import httpx
from fastapi import Request
from fastapi.responses import StreamingResponse



# SQLite database path
DATABASE_URL = "sqlite:///./db.sqlite3"
database = Database(DATABASE_URL)
app = FastAPI()
model_path = Path(__file__).parent / "model"

# Pass it as a Path object directly, not a string
tokenizer = AutoTokenizer.from_pretrained(model_path, local_files_only=True)
model = AutoModelForSequenceClassification.from_pretrained(model_path, local_files_only=True)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # You can restrict this to "http://127.0.0.1:5500" for safety
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Token system
SECRET_KEY = "gA9fK!3xBv8#Q@1lT^yZ29sNm*LrE6Wb"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440 
bearer_scheme = HTTPBearer()

# Connect to DB
@app.on_event("startup")
async def startup():
    await database.connect()

@app.on_event("shutdown")
async def shutdown():
    await database.disconnect()

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def hash_password(password: str):
    return pwd_context.hash(password)

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

@app.post("/api/register")
async def register(user: UserCreate):
    # Check if username or email already exist
    existing = await database.fetch_one(
        "SELECT * FROM users WHERE username = :username OR email = :email",
        {"username": user.username, "email": user.email}
    )
    if existing:
        raise HTTPException(status_code=400, detail="Username or email already taken.")

    # Hash the password
    hashed = hash_password(user.password)

    # Insert user with email
    insert = """
    INSERT INTO users (username, email, password)
    VALUES (:username, :email, :password)
    """
    await database.execute(insert, {
        "username": user.username,
        "email": user.email,
        "password": hashed
    })
    access_token = create_access_token(data={"sub": user.username})
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/api/login")
async def login(user: UserLogin):
    query = "SELECT * FROM users WHERE email = :email"
    db_user = await database.fetch_one(query, {"email": user.email})

    if not db_user:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    if not verify_password(user.password, db_user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    # Create and return JWT token if valid
    access_token = create_access_token(data={"sub": db_user["username"]})
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/api/me")
async def get_me(token: HTTPAuthorizationCredentials = Security(bearer_scheme)):
    try:
        payload = jwt.decode(token.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")
        return {"username": username}
    except:
        raise HTTPException(status_code=401, detail="Invalid token")
    
@app.post("/api/classify")
async def classify_prompt(msg: MessageInput):
    inputs = tokenizer(msg.prompt, return_tensors="pt", truncation=True, padding=True)
    with torch.no_grad():
        outputs = model(**inputs)
    label = torch.argmax(outputs.logits, dim=1).item()
    return {"label": label}

@app.post("/api/chat/session")
async def create_chat_session(title: str = "New Chat", token: HTTPAuthorizationCredentials = Security(bearer_scheme)):
    payload = jwt.decode(token.credentials, SECRET_KEY, algorithms=[ALGORITHM])
    username = payload.get("sub")

    user = await database.fetch_one("SELECT id FROM users WHERE username = :username", {"username": username})

    query = "INSERT INTO chat_sessions (user_id, title) VALUES (:user_id, :title)"
    session_id = await database.execute(query, {"user_id": user["id"], "title": title})
    return {"session_id": session_id}

@app.post("/api/chat/message")
async def save_message(payload: MessagePayload, token: HTTPAuthorizationCredentials = Security(bearer_scheme)):
    decoded = jwt.decode(token.credentials, SECRET_KEY, algorithms=[ALGORITHM])
    username = decoded.get("sub")

    user = await database.fetch_one("SELECT id FROM users WHERE username = :username", {"username": username})

    # Ensure the session belongs to this user
    session_check = await database.fetch_one("SELECT id FROM chat_sessions WHERE id = :id AND user_id = :user_id", {
        "id": payload.session_id, "user_id": user["id"]
    })
    if not session_check:
        raise HTTPException(status_code=403, detail="Session does not belong to user.")

    # Save message
    await database.execute("""
        INSERT INTO chat_messages (session_id, is_user, message)
        VALUES (:session_id, :is_user, :message)
    """, {
        "session_id": payload.session_id,
        "is_user": payload.is_user,
        "message": payload.message
    })

    return {"status": "saved"}

@app.get("/api/chat/history/{session_id}")
async def get_session_messages(session_id: int, token: HTTPAuthorizationCredentials = Security(bearer_scheme)):
    payload = jwt.decode(token.credentials, SECRET_KEY, algorithms=[ALGORITHM])
    username = payload.get("sub")
    user = await database.fetch_one("SELECT id FROM users WHERE username = :username", {"username": username})

    # Check if session belongs to user
    session_check = await database.fetch_one("SELECT id FROM chat_sessions WHERE id = :id AND user_id = :user_id", {
        "id": session_id, "user_id": user["id"]
    })
    if not session_check:
        raise HTTPException(status_code=403, detail="Forbidden access to session.")

    query = """
        SELECT message, is_user, timestamp
        FROM chat_messages
        WHERE session_id = :session_id
        ORDER BY timestamp ASC
    """
    rows = await database.fetch_all(query, {"session_id": session_id})
    return rows

@app.get("/api/chat/sessions")
async def get_user_sessions(token: HTTPAuthorizationCredentials = Security(bearer_scheme)):
    payload = jwt.decode(token.credentials, SECRET_KEY, algorithms=[ALGORITHM])
    username = payload.get("sub")

    user = await database.fetch_one("SELECT id FROM users WHERE username = :username", {"username": username})
    rows = await database.fetch_all("""
        SELECT id, title, created_at
        FROM chat_sessions
        WHERE user_id = :user_id
        ORDER BY created_at DESC
    """, {"user_id": user["id"]})

    return rows

@app.post("/api/generate")
async def generate_response(payload: GenerateRequest):
    print("🧠 [API] /api/generate called")
    print("📥 Prompt:", payload.prompt)

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            print("🌐 Sending request to Ollama...")
            response = await client.post("http://localhost:11434/api/generate", json={
                "model": payload.model,
                "prompt": payload.prompt,
                "stream": False
            })

        print("📡 Ollama response status:", response.status_code)
        raw = response.text
        print("📄 Raw Ollama response:", raw)

        data = response.json()
        reply = data.get("response", "")
        print("✅ Final parsed response:", reply)
        return {"response": reply}

    except Exception as e:
        print("💥 /api/generate failed:", str(e))
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Model error: {str(e)}")
