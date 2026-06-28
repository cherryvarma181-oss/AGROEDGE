from typing import Generator, Optional
from fastapi import Header, HTTPException, Depends, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from jose import jwt, JWTError

from app.db.session import SessionLocal
from app.models.user import User
from app.config.settings import settings
from app.core.security import ALGORITHM

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login")

# ==========================
# DATABASE DEPENDENCY
# ==========================
def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


# ==========================
# JWT AUTH USER
# ==========================
def get_current_user(
    db: Session = Depends(get_db),
    token: str = Depends(oauth2_scheme)
) -> User:
    """
    Verify JWT access token and return the current user.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        token_type: str = payload.get("type")
        if user_id is None or token_type != "access":
            print(f"DEBUG: get_current_user 401 - user_id={user_id}, token_type={token_type}")
            raise credentials_exception
    except JWTError as e:
        print(f"DEBUG: get_current_user 401 - JWTError: {e}")
        raise credentials_exception
        
    user = db.query(User).filter(User.id == int(user_id)).first()
    if not user:
        print(f"DEBUG: get_current_user 401 - User ID {user_id} not found in DB")
        raise credentials_exception
        
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=user.suspension_reason or "Your account has been suspended. Please contact support."
        )
        
    return user


# ==========================
# VERIFIED USER DEPENDENCY
# ==========================
def get_current_verified_user(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    Allows access only if phone is verified.
    """

    if not current_user.is_phone_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Phone not verified"
        )

    return current_user


# ==========================
# ADMIN DEPENDENCY
# ==========================
def get_current_admin(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    Allows access only if role is admin or superadmin.
    """
    print(f"DEBUG: get_current_admin check - user_id={current_user.id}, roles='{current_user.roles}'")
    if not current_user.roles or not any(role in [r.lower() for r in current_user.roles] for role in ["admin", "superadmin"]):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Operation not permitted. Admin privileges required."
        )
    return current_user

# ==========================
# OPTIONAL USER DEPENDENCY
# ==========================
def get_current_user_optional(
    db: Session = Depends(get_db),
    authorization: Optional[str] = Header(None)
) -> Optional[User]:
    """
    Returns the current user if a valid token is provided, else returns None.
    Does not raise 401 if token is missing.
    """
    if not authorization or not authorization.startswith("Bearer "):
        return None
    
    token = authorization.split(" ")[1]
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        token_type: str = payload.get("type")
        if user_id is None or token_type != "access":
            return None
    except JWTError:
        return None
        
    user = db.query(User).filter(User.id == int(user_id)).first()
    return user


# ==========================
# KYC-VERIFIED TRANSPORTER
# ==========================
def get_current_kyc_verified_transporter(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    Allows access only if the transporter's KYC has been APPROVED by admin.
    Admins are allowed to bypass this check for monitoring.
    """
    if "admin" in current_user.roles or "superadmin" in current_user.roles:
        return current_user

    profile = current_user.transporter_profile
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "not_transporter", "message": "You do not have a transporter profile."}
        )
    if not profile.is_verified or profile.kyc_status != "APPROVED":
        if profile.kyc_status == "REJECTED":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "kyc_rejected",
                    "message": "Your KYC has been rejected. Please update your documents and resubmit.",
                    "reason": profile.rejection_reason or "Documents could not be verified."
                }
            )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "kyc_pending",
                "message": "Your KYC is under review. You will be notified once approved by the admin."
            }
        )
    return current_user
