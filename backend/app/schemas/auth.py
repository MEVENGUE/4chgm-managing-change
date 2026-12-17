from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class NewPassword(BaseModel):
    password: str = Field(min_length=12, max_length=512)

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Le mot de passe ne peut pas être vide.")
        return value


class RegisterRequest(NewPassword):
    email: EmailStr
    firstName: str = Field(min_length=1, max_length=100)
    lastName: str = Field(min_length=1, max_length=100)
    username: str = Field(default="", max_length=64)
    company: str = Field(default="", max_length=255)
    role: str = Field(default="", max_length=64)
    invitationToken: str | None = Field(default=None, min_length=32, max_length=128)

    @field_validator("firstName", "lastName")
    @classmethod
    def validate_name(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Le nom et le prénom sont requis.")
        return value.strip()


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(max_length=1024)
    remember: bool = False


class RefreshRequest(BaseModel):
    refreshToken: str = Field(max_length=4096)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(NewPassword):
    token: str = Field(min_length=32, max_length=128)


class ChangePasswordRequest(NewPassword):
    currentPassword: str = Field(min_length=1, max_length=1024)


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    firstName: str | None = Field(default=None, min_length=1, max_length=100)
    lastName: str | None = Field(default=None, min_length=1, max_length=100)
    role: str | None = Field(default=None, max_length=64)
    phone: str | None = Field(default=None, max_length=48)
    timezone: str | None = Field(default=None, max_length=64)
    department: str | None = Field(default=None, max_length=120)
    bio: str | None = Field(default=None, max_length=2000)
    language: str | None = Field(default=None, min_length=2, max_length=16)


class AccessResponse(BaseModel):
    accessRole: Literal["owner", "editor", "viewer"]
    workspaceId: str
    organizationId: str
    organizationName: str


class UserResponse(AccessResponse):
    id: str
    email: str
    firstName: str
    lastName: str
    username: str
    company: str
    role: str
    avatarUrl: str | None = None
    locale: str = "en"
    language: str = "en"
    phone: str = ""
    timezone: str = ""
    department: str = ""
    bio: str = ""
    createdAt: str


class AuthResponse(AccessResponse):
    token: str
    refreshToken: str
    user: UserResponse
    expiresAt: str
