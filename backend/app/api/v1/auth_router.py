from fastapi import APIRouter, Depends, HTTPException, status, Request, Response
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, or_
from datetime import datetime, timedelta, timezone
from typing import Any
import re

from app.api.dependencies import get_db, get_current_user
from app.core.security import get_password_hash, verify_password, create_access_token, create_refresh_token
from app.core.config import settings
from app.models.user import User
from app.models.refresh_token import RefreshToken
from app.models.setting import AppSetting
from app.services.otp_service import otp_service
from app.schemas.auth import SignupRequest, LoginRequest, AdminLoginRequest, Admin2FARequest, TokenResponse, SwitchRoleRequest

router = APIRouter()

REFRESH_TOKEN_COOKIE_KEY = "refresh_token"

def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=REFRESH_TOKEN_COOKIE_KEY,
        value=token,
        httponly=True,
        secure=False,
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/",
    )

def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key=REFRESH_TOKEN_COOKIE_KEY,
        path="/",
    )


def _normalize_mobile_number(mobile: str | None) -> str:
    return re.sub(r"\D", "", mobile or "")


def _find_user_by_mobile(db: Session, mobile: str):
    normalized_mobile = _normalize_mobile_number(mobile)
    if not normalized_mobile:
        return None

    last_ten = normalized_mobile[-10:] if len(normalized_mobile) >= 10 else normalized_mobile

    return db.query(User).filter(
        or_(
            User.mobile_number == normalized_mobile,
            User.mobile_number == mobile.strip(),
            func.right(func.regexp_replace(User.mobile_number, r"\D", "", "g"), len(last_ten)) == last_ten,
        )
    ).first()

@router.get("/check-user")
def check_user(
    *,
    db: Session = Depends(get_db),
    username: str  # email or mobile
) -> Any:
    """
    Check if a user exists by email or mobile.
    """
    user = db.query(User).filter(
        (User.email == username) |
        (func.right(func.regexp_replace(User.mobile_number, r"\D", "", "g"), 10) == _normalize_mobile_number(username)[-10:])
    ).first()
    return {"exists": user is not None}


@router.post("/register-otp")
def register_send_otp(
    *,
    db: Session = Depends(get_db),
    mobile: str
) -> Any:
    """
    Send OTP for registration verification.
    """
    return otp_service.send_otp(db, _normalize_mobile_number(mobile), "Registration")


@router.post("/register-verify")
def register_verify_otp(
    *,
    db: Session = Depends(get_db),
    mobile: str,
    otp: str
) -> Any:
    """
    Verify OTP and check if user exists.
    """
    mobile = _normalize_mobile_number(mobile)
    otp_service.verify_otp(db, mobile, otp)
    
    user = _find_user_by_mobile(db, mobile)
    return {
        "exists": user is not None,
        "message": "Mobile verified successfully",
        "username": user.username if user else None,
        "email": user.email if user else None,
        "roles": user.roles if user else []
    }


@router.post("/signup")
def signup(
    *,
    db: Session = Depends(get_db),
    request: SignupRequest
) -> Any:
    """
    Register a new user directly or add a new role to an existing user.
    """
    request.email = request.email.strip().lower()
    request.mobile = _normalize_mobile_number(request.mobile)
    request.username = request.username.strip()

    # Consolidate roles: handle singular 'role' and plural 'roles' from frontend
    requested_roles = request.roles if request.roles else []
    if request.role and request.role not in requested_roles:
        requested_roles.append(request.role)
    if not requested_roles:
        requested_roles = ["farmer"]

    # Check for existing user by email or mobile
    existing_user = db.query(User).filter(
        (User.email == request.email) |
        (User.mobile_number == request.mobile) |
        (func.right(func.regexp_replace(User.mobile_number, r"\D", "", "g"), 10) == request.mobile[-10:])
    ).first()

    if existing_user:
        # Check if any of the requested roles are already assigned to this user
        already_has_role = any(role in (existing_user.roles or []) for role in requested_roles)
        
        if already_has_role:
            role_str = ", ".join(requested_roles)
            raise HTTPException(
                status_code=400, 
                detail=f"You are already registered with this mobile/email as a {role_str}. Please login instead."
            )
        
        # Add the new roles to the existing user
        current_roles = list(existing_user.roles or [])
        for role in requested_roles:
            if role not in current_roles:
                current_roles.append(role)
        
        existing_user.roles = current_roles
        db.commit()
        db.refresh(existing_user)
        
        return {"message": f"Successfully added {', '.join(requested_roles)} role to your account. Please login to continue."}

    # If no existing user, check if username is taken by someone else
    username_exists = db.query(User).filter(User.username == request.username).first() is not None
    if username_exists:
        raise HTTPException(status_code=400, detail="username_exists")

    # Create new user
    new_user = User(
        username=request.username,
        email=request.email,
        mobile_number=request.mobile,
        hashed_password=get_password_hash(request.password),
        roles=requested_roles,
        is_active=True,
        is_phone_verified=False
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Notify admins about the new user registration
    from app.services.notification_service import notification_service
    notification_service.emit_admin_notification(
        db,
        f"👤 New User Registered: {new_user.username} ({', '.join(new_user.roles)})",
        "ADMIN_USER_REGISTRATION",
        f"/admin/dashboard?tab=users"
    )

    return {"message": "Registration successful. Please login to continue."}


@router.get("/login", include_in_schema=False)
def login_get_dummy():
    """Silently catch stray GET requests to /login (e.g. from browser prefetch) to prevent 405 errors."""
    return Response(status_code=204)

@router.post("/login")
def login(
    *,
    response: Response,
    db: Session = Depends(get_db),
    request: LoginRequest
) -> Any:
    """
    Login with mobile number and OTP OR email, password, and role.
    Returns access_token in body; sets refresh_token as HttpOnly cookie.
    """
    user = None
    
    if request.email and request.password:
        # Handle Email + Password (+ Role) login
        request.email = request.email.strip().lower()
        user = db.query(User).options(
            joinedload(User.farmer_profile),
            joinedload(User.seller_profile),
            joinedload(User.buyer_profile),
            joinedload(User.transporter_profile)
        ).filter(User.email == request.email).first()

        if not user:
            raise HTTPException(
                status_code=404,
                detail="This email is not registered. Please create an account to continue."
            )
        
        if not verify_password(request.password, user.hashed_password):
            raise HTTPException(
                status_code=401,
                detail="Invalid password."
            )
            
        if request.role and request.role not in (user.roles or []):
            raise HTTPException(
                status_code=403,
                detail=f"You are not registered as a {request.role.capitalize()}. Please go to the Registration page to sign up for this role, or login with your existing role."
            )
            
    elif request.mobile_number:
        # Handle Mobile + OTP login
        request.mobile_number = _normalize_mobile_number(request.mobile_number)
        print(f"DEBUG: Login attempt for mobile='{request.mobile_number}'")

        user = db.query(User).options(
            joinedload(User.farmer_profile),
            joinedload(User.seller_profile),
            joinedload(User.buyer_profile),
            joinedload(User.transporter_profile)
        ).filter(
            or_(
                User.mobile_number == request.mobile_number,
                func.right(func.regexp_replace(User.mobile_number, r"\D", "", "g"), len(request.mobile_number[-10:])) == request.mobile_number[-10:]
            )
        ).first()
        
        if not user:
            raise HTTPException(
                status_code=404,
                detail="This mobile number is not registered. Please create an account to continue."
            )

        if request.role and request.role not in (user.roles or []):
            raise HTTPException(
                status_code=403,
                detail=f"You are not registered as a {request.role.capitalize()}. Please go to the Registration page to sign up for this role, or login with your existing role."
            )

        # If no OTP provided, send one
        if not request.otp:
            return otp_service.send_otp(db, request.mobile_number, "Login")

        # VERIFY OTP
        otp_service.verify_otp(db, request.mobile_number, request.otp)
    else:
        raise HTTPException(
            status_code=400,
            detail="Either mobile_number or email and password must be provided."
        )

    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail=user.suspension_reason or "Your account has been suspended. Please contact support."
        )

    # Create Tokens
    access_token = create_access_token(subject=user.id, role=request.role)
    refresh_token_str = create_refresh_token(subject=user.id)

    # Save Refresh Token to DB
    db_refresh = RefreshToken(
        token=refresh_token_str,
        user_id=user.id,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    )
    db.add(db_refresh)
    db.commit()

    # Set Cookie
    _set_refresh_cookie(response, refresh_token_str)

    has_profile = bool(user.farmer_profile or user.buyer_profile or user.seller_profile or user.transporter_profile)

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "has_profile": has_profile,
        "user_id": user.id,
        "name": user.full_name or user.username or "Unknown",
        "roles": user.roles if user.roles else ["farmer"],
        "mobile_number": user.mobile_number,
        "email": user.email,
        # Cross-role KYC autofill payload
        "first_name": user.first_name,
        "middle_name": user.middle_name,
        "last_name": user.last_name,
        "gender": user.gender,
        "date_of_birth": str(user.date_of_birth) if user.date_of_birth else None,
        "country": (user.address_metadata or {}).get("country", "India"),
        "state": user.state,
        "district": user.district,
        "village": (user.address_metadata or {}).get("village"),
        "pincode": user.pincode,
        "id_type": user.id_type,
        "id_number": user.id_number,
        "id_verified": user.id_verified,
        "bank_name": user.bank_name,
        "bank_account_number": user.bank_account_number,
        "ifsc_code": user.ifsc_code,
        "bank_verified": user.bank_verified,
        "education_level": user.education_level,
        "preferred_language": user.preferred_language,
        "photo_url": user.photo_url,
        "message": "Login successful"
    }


@router.post("/admin/login")
def admin_login(
    *,
    response: Response,
    request: Request,
    db: Session = Depends(get_db),
    login_data: AdminLoginRequest
) -> Any:
    """
    Consolidated Admin Login: Validate email/password and issue tokens directly.
    (OTP Verification Removed as per user request)
    """
    admin = db.query(User).filter(User.email == login_data.email).first()
    if not admin or not admin.roles or not any(r in admin.roles for r in ["admin", "superadmin"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials or unauthorized access"
        )

    if not verify_password(login_data.password, admin.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials"
        )

    if not admin.is_active:
        raise HTTPException(
            status_code=403,
            detail="Your admin account has been suspended. Please contact a superadmin."
        )

    # Create Tokens
    access_token = create_access_token(subject=admin.id)
    refresh_token_str = create_refresh_token(subject=admin.id)

    # Save Refresh Token
    db_refresh = RefreshToken(
        token=refresh_token_str,
        user_id=admin.id,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    )
    db.add(db_refresh)
    db.commit()

    # Set refresh cookie
    _set_refresh_cookie(response, refresh_token_str)

    # Determine the primary administrative role
    primary_role = "admin"
    if admin.roles:
        if "superadmin" in admin.roles:
            primary_role = "superadmin"
        elif "admin" in admin.roles:
            primary_role = "admin"
        else:
            primary_role = admin.roles[0]

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "roles": admin.roles,
        "role": primary_role,
        "user_id": admin.id,
        "email": admin.email
    }


@router.post("/admin/2fa")
def admin_2fa_verify():
    """Deprecated: Admin 2FA is no longer required."""
    raise HTTPException(status_code=status.HTTP_410_GONE, detail="Admin 2FA is deprecated. Use /admin/login directly.")


@router.post("/refresh")
def refresh_token(
    request: Request,
    response: Response,
    db: Session = Depends(get_db)
):
    """
    Get a new access token using the refresh token stored in the HttpOnly cookie.
    """
    token = request.cookies.get(REFRESH_TOKEN_COOKIE_KEY)
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token provided")

    db_token_any = db.query(RefreshToken).filter(
        RefreshToken.token == token
    ).first()

    if not db_token_any:
        _clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="Invalid refresh token")

    if db_token_any.expires_at <= datetime.now(timezone.utc):
        _clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="Refresh token expired")

    if db_token_any.revoked:
        # SECURITY THREAT DETECTED: A revoked refresh token is being reused.
        # This could mean the token was stolen. Invalidate all sessions for this user.
        db.query(RefreshToken).filter(RefreshToken.user_id == db_token_any.user_id).update({"revoked": True})
        db.commit()
        _clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="Security Alert: Refresh token reuse detected. All sessions have been terminated. Please log in again.")

    db_token = db_token_any

    # Implement RTR (Refresh Token Rotation):
    # 1. Revoke the current token so it can't be used again
    db_token.revoked = True

    # 2. Issue a new access token
    new_access_token = create_access_token(subject=db_token.user_id)
    
    # 3. Issue a new refresh token
    new_refresh_token_str = create_refresh_token(subject=db_token.user_id)
    
    # 4. Save the new refresh token to the database
    new_db_refresh = RefreshToken(
        token=new_refresh_token_str,
        user_id=db_token.user_id,
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    )
    db.add(new_db_refresh)
    db.commit()

    # 5. Set the new refresh token in the cookie
    _set_refresh_cookie(response, new_refresh_token_str)

    # Also check if user has a profile based on role
    user = db.query(User).options(
        joinedload(User.farmer_profile),
        joinedload(User.seller_profile),
        joinedload(User.buyer_profile),
        joinedload(User.transporter_profile)
    ).filter(User.id == db_token.user_id).first()
    
    if not user:
        raise HTTPException(status_code=401, detail="User no longer exists")
        
    has_profile = False
    farmer_id = None
    buyer_id = None
    seller_id = None
    transporter_id = None
    
    if user.farmer_profile:
        has_profile = True
        farmer_id = str(user.farmer_profile.farmer_id)
    if user.buyer_profile:
        has_profile = True
        buyer_id = str(user.buyer_profile.buyer_id)
    if user.seller_profile:
        has_profile = True
        seller_id = str(user.seller_profile.seller_id)
    if user.transporter_profile:
        has_profile = True
        transporter_id = str(user.transporter_profile.id)

    return {
        "access_token": new_access_token,
        "token_type": "bearer",
        "has_profile": has_profile,
        "roles": user.roles if user.roles else ["farmer"],
        "user_id": db_token.user_id,
        "name": user.full_name or user.username or "Unknown",
        "mobile_number": user.mobile_number,
        "email": user.email,
        "farmer_id": farmer_id,
        "seller_id": seller_id,
        "buyer_id": buyer_id,
        "transporter_id": transporter_id
    }

@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db)
):
    """
    Logout: revoke the refresh token in DB and clear the HttpOnly cookie.
    """
    token = request.cookies.get(REFRESH_TOKEN_COOKIE_KEY)

    if token:
        # Revoke the token in the database
        db_token = db.query(RefreshToken).filter(
            RefreshToken.token == token,
            RefreshToken.revoked == False
        ).first()
        if db_token:
            db_token.revoked = True
            db.commit()

    # Always clear the cookie regardless
    _clear_refresh_cookie(response)

    return {"message": "Logged out successfully"}


@router.get("/terms/{role}")
def get_terms(
    role: str,
    db: Session = Depends(get_db)
):
    """
    Get the Terms and Conditions for a specific role without authentication.
    """
    valid_roles = ["farmer", "buyer", "seller", "transporter"]
    if role not in valid_roles:
        raise HTTPException(status_code=400, detail="Invalid role")
        
    setting_key = f"terms_{role}"
    setting = db.query(AppSetting).filter(AppSetting.key == setting_key).first()
    
    # Fallback default texts if not set in DB
    default_texts = {
        "farmer": "By registering as a Farmer, you agree to provide accurate crop information and adhere to our platform guidelines. (Please update in Admin Dashboard)",
        "buyer": "By registering as a Buyer, you agree to prompt payments and our dispute resolution policies. (Please update in Admin Dashboard)",
        "seller": "By registering as a Seller, you agree to fulfill orders on time and maintain quality standards. (Please update in Admin Dashboard)",
        "transporter": "By registering as a Transporter, you agree to safely deliver goods within the required timeframe. (Please update in Admin Dashboard)"
    }
    
    terms_text = setting.value if setting and setting.value else default_texts.get(role, "")
    
    return {"role": role, "terms_text": terms_text}


@router.post("/switch-role")
def switch_role(
    *,
    db: Session = Depends(get_db),
    request: SwitchRoleRequest,
    current_user: User = Depends(get_current_user)
) -> Any:
    """
    Switch user role. If user doesn't have the requested role yet,
    it is automatically added (any user can explore any role).
    """
    VALID_ROLES = ["farmer", "buyer", "seller", "transporter"]
    if request.role not in VALID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role '{request.role}'. Must be one of: {VALID_ROLES}"
        )

    user = db.query(User).options(
        joinedload(User.farmer_profile),
        joinedload(User.seller_profile),
        joinedload(User.buyer_profile),
        joinedload(User.transporter_profile)
    ).filter(User.id == current_user.id).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )

    # Auto-add the role if user doesn't have it yet
    current_roles = list(user.roles or [])
    if request.role not in current_roles:
        current_roles.append(request.role)
        user.roles = current_roles
        db.commit()
        db.refresh(user)

    # Determine whether user already has a profile for the requested role
    has_role_profile = {
        "farmer": bool(user.farmer_profile),
        "seller": bool(user.seller_profile),
        "buyer": bool(user.buyer_profile),
        "transporter": bool(user.transporter_profile),
    }.get(request.role, False)

    # Create new Token with the specified role
    access_token = create_access_token(subject=user.id, role=request.role)

    has_profile = bool(user.farmer_profile or user.buyer_profile or user.seller_profile or user.transporter_profile)

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "has_profile": has_profile,
        "has_role_profile": has_role_profile,  # specific to the new role
        "user_id": user.id,
        "name": user.full_name or user.username or "Unknown",
        "roles": user.roles if user.roles else ["farmer"],
        "mobile_number": user.mobile_number,
        "email": user.email,
        # Cross-role KYC autofill payload
        "first_name": user.first_name,
        "middle_name": user.middle_name,
        "last_name": user.last_name,
        "gender": user.gender,
        "date_of_birth": str(user.date_of_birth) if user.date_of_birth else None,
        "country": (user.address_metadata or {}).get("country", "India"),
        "state": user.state,
        "district": user.district,
        "village": (user.address_metadata or {}).get("village"),
        "pincode": user.pincode,
        "id_type": user.id_type,
        "id_number": user.id_number,
        "id_verified": user.id_verified,
        "bank_name": user.bank_name,
        "bank_account_number": user.bank_account_number,
        "ifsc_code": user.ifsc_code,
        "bank_verified": user.bank_verified,
        "education_level": user.education_level,
        "preferred_language": user.preferred_language,
        "photo_url": user.photo_url,
        "message": f"Successfully switched role to {request.role}"
    }
