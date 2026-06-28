from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional

class SignupRequest(BaseModel):
    username: str
    email: EmailStr
    mobile: str
    password: str
    role: Optional[str] = None
    roles: Optional[list[str]] = None

class LoginRequest(BaseModel):
    mobile_number: Optional[str] = None
    otp: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    role: Optional[str] = None


class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: str

class Admin2FARequest(BaseModel):
    email: EmailStr
    otp: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    has_profile: bool
    user_id: int
    name: str
    roles: list[str]
    message: str

class SwitchRoleRequest(BaseModel):
    role: str
    user_id: Optional[int] = None  # Deprecated: derived from auth token
