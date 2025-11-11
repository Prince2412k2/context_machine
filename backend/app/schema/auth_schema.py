from pydantic import BaseModel

class SupabaseToken(BaseModel):
    access_token: str

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
