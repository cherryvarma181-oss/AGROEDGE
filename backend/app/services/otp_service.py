import random
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from fastapi import HTTPException

from app.models.otp import OTP
from app.models.user import User
from app.core.security import create_access_token

from app.config.settings import settings

class OTPService:

    def send_otp(self, db: Session, mobile_number: str, purpose: str = "Login"):
        otp = str(random.randint(100000, 999999))
        expiry_time = datetime.now(timezone.utc) + timedelta(minutes=5)

        db_otp = OTP(
            mobile_number=mobile_number,
            otp_code=otp,
            expires_at=expiry_time
        )

        db.add(db_otp)
        db.commit()

        if settings.ENV == "development":
            print(f"{purpose} OTP for {mobile_number} is: {otp}")
            return {"message": "OTP sent successfully", "otp": otp}
        
        return {"message": "OTP sent successfully"}

    def send_otp_to_email(self, db: Session, email: str, purpose: str = "Login"):
        otp = str(random.randint(100000, 999999))
        expiry_time = datetime.now(timezone.utc) + timedelta(minutes=5)

        db_otp = OTP(
            email=email,
            otp_code=otp,
            expires_at=expiry_time
        )

        db.add(db_otp)
        db.commit()

        # In development, we still print it
        if settings.ENV == "development" or email == "admin@agripro.com":
            print(f"DEBUG: {purpose} OTP for {email} is: {otp}")

        # If it's the test admin, skip real email sending
        if email == "admin@agripro.com":
            print(f"Skipping real email for TEST ADMIN: {email}")
            return {"message": f"Verification code (TEST) printed to console for {email}", "otp": otp}

        # Integrate with Brevo
        from app.services.email_service import email_service
        import asyncio
        
        # We wrap it in a try-except to not crash the request if email fails, 
        # though EmailService.send_otp_email handles HTTPException
        try:
            # Since this is a sync method in a typical SQLAlchemy setup, 
            # and we are using an async email service, we might need to handle this.
            # However, for simplicity in this specific project structure:
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            loop.run_until_complete(email_service.send_otp_email(email, otp))
        except Exception as e:
            print(f"Error sending email: {e}")
            # In development we might want to know, but let's not block
            pass

        response_data = {"message": f"Verification code sent to {email}"}
        if settings.ENV == "development":
            response_data["otp"] = otp
        return response_data

    def verify_otp(self, db: Session, identifier: str, otp: str, is_email: bool = False):
        # Ensure otp is treated as a clean string
        raw_otp = str(otp)
        otp = raw_otp.strip()
        current_time = datetime.now(timezone.utc)
        
        print(f"DEBUG: Verifying OTP for {identifier}. Raw='{raw_otp}', Trimmed='{otp}'")

        query = db.query(OTP).filter(
            OTP.otp_code == otp,
            OTP.is_used == False,
            OTP.expires_at > current_time
        )

        if is_email:
            query = query.filter(OTP.email == identifier)
        else:
            query = query.filter(OTP.mobile_number == identifier)

        db_otp = query.first()

        if not db_otp:
            # Detailed error checking
            check_query = db.query(OTP).filter(OTP.otp_code == otp)
            if is_email:
                check_query = check_query.filter(OTP.email == identifier)
            else:
                check_query = check_query.filter(OTP.mobile_number == identifier)
            
            latest_otp = check_query.order_by(OTP.created_at.desc()).first()
            
            if not latest_otp:
                raise HTTPException(status_code=400, detail="Invalid verification code")
            if latest_otp.is_used:
                raise HTTPException(status_code=400, detail="This code has already been used")
            if latest_otp.expires_at <= current_time:
                raise HTTPException(status_code=400, detail="Verification code has expired")
            
            raise HTTPException(status_code=400, detail="Invalid verification code")

        # Mark OTP used
        db_otp.is_used = True
        
        # Find User
        if is_email:
            user = db.query(User).filter(User.email == identifier).first()
        else:
            user = db.query(User).filter(User.mobile_number == identifier).first()
        
        # If user exists, activate them
        if user:
            if is_email:
                # For email, we might not have a separate is_email_verified, 
                # but we can set is_active
                user.is_active = True
            else:
                user.is_phone_verified = True
                user.is_active = True
        
        db.commit()
        return {"message": "OTP verified successfully"}

otp_service = OTPService()
