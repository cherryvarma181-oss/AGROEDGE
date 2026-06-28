from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.dependencies import get_db
from app.services.otp_service import otp_service

from app.models.user import User

router = APIRouter()

@router.post("/send-otp")
def send_otp(
    mobile_number: str = None, 
    email: str = None, 
    purpose: str = "Login", 
    db: Session = Depends(get_db)
):
    """
    Generate and send an OTP via Mobile or Email.
    """
    if not mobile_number and not email:
        raise HTTPException(status_code=400, detail="Mobile number or Email is required")

    identifier = email if email else mobile_number
    is_email = bool(email)

    if purpose == "Login":
        if is_email:
            user = db.query(User).filter(User.email == email).first()
        else:
            user = db.query(User).filter(User.mobile_number == mobile_number).first()
            
        if not user:
            raise HTTPException(
                status_code=404, 
                detail=f"This {'email' if is_email else 'mobile number'} is not registered."
            )
    
    if purpose == "Registration" and not is_email: # Registration usually mobile-first here
        user = db.query(User).filter(User.mobile_number == mobile_number).first()
        if user:
            raise HTTPException(
                status_code=400, 
                detail="This mobile number is already registered. Please login instead."
            )
    
    if is_email:
        return otp_service.send_otp_to_email(db, email, purpose)
    else:
        return otp_service.send_otp(db, mobile_number, purpose)

@router.post("/verify-otp")
def verify_otp(
    mobile_number: str = None, 
    email: str = None, 
    otp: str = None, 
    db: Session = Depends(get_db)
):
    """
    Verify the OTP for a mobile number or email.
    """
    if not otp:
        raise HTTPException(status_code=400, detail="OTP is required")
        
    if email:
        return otp_service.verify_otp(db, email, otp, is_email=True)
    elif mobile_number:
        return otp_service.verify_otp(db, mobile_number, otp, is_email=False)
    else:
        raise HTTPException(status_code=400, detail="Mobile number or Email is required")
