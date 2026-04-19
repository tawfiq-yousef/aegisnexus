from pydantic import BaseModel

class UserCreate(BaseModel):
    username: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class MessageInput(BaseModel):
    prompt: str

class MessagePayload(BaseModel):
    session_id: int
    message: str
    is_user: bool

class GenerateRequest(BaseModel):
    prompt: str
    model: str = "gemma:2b-instruct-q4_0"
    stream: bool = True