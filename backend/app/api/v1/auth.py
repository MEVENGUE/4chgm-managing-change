from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.deps import get_current_user
from app.database import get_db
from app.models import User
from app.schemas.auth import (
    AuthResponse, ChangePasswordRequest, ForgotPasswordRequest, LoginRequest, ProfileUpdate,
    RefreshRequest, RegisterRequest, ResetPasswordRequest, UserResponse,
)
from app.services import auth_service, recovery

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=AuthResponse)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    return auth_service.register_user(db, payload)


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    return auth_service.login_user(db, payload.email, payload.password, payload.remember)


@router.post("/refresh", response_model=AuthResponse)
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)):
    return auth_service.refresh_session(db, payload.refreshToken)


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return auth_service.user_to_response(db, user)


@router.patch("/me", response_model=UserResponse)
def update_me(payload: ProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return auth_service.update_profile(db, user, payload)


@router.post("/forgot-password", status_code=202)
def forgot_password(payload: ForgotPasswordRequest, background: BackgroundTasks):
    if not get_settings().recovery_enabled:
        raise HTTPException(503, "La récupération par courriel n’est pas configurée. Contactez votre administrateur.")
    background.add_task(recovery.request_recovery, payload.email)
    return {"accepted": True}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    recovery.reset_password(db, payload.token, payload.password)
    return {"ok": True}


@router.post("/change-password")
def change_password(payload: ChangePasswordRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    recovery.change_password(db, user, payload.currentPassword, payload.password)
    return {"ok": True}
