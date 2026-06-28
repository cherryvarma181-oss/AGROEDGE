from sqlalchemy import func
from sqlalchemy.orm import Session
from typing import Optional, Any
from app.models.seller import Seller
from app.schemas.seller import SellerCreate, SellerUpdate
from fastapi import HTTPException, status
import uuid
import httpx
from app.config.settings import settings

class SellerService:
    def create_profile(self, db: Session, seller_in: SellerCreate, user_id: int) -> Seller:
        from app.models.user import User
        # Check if seller profile already exists
        existing_profile = db.query(Seller).filter(Seller.user_id == user_id).first()
        if existing_profile:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Seller profile already exists"
            )

        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        # Extract and update Identity Fields directly on User model
        identity_fields = [
            "first_name", "middle_name", "last_name", "gender", "mobile_number",
            "education_level", "preferred_language", "date_of_birth",
            "country", "state", "district", "village", "pincode", "address",
            "photo_url", "id_type", "id_number", "id_document_url",
            "ifsc_code", "bank_name", "bank_account_number", "payout_enabled", "bank_verified", "blank_check_url"
        ]

        seller_data = seller_in.dict(exclude={"id_number", "bank_account_number"})
        
        for field in identity_fields:
            if hasattr(seller_in, field) and getattr(seller_in, field) is not None:
                val = getattr(seller_in, field)
                if hasattr(val, "value"):
                    val = val.value
                if field == "mobile_number" and not str(val).strip():
                    continue
                setattr(user, field, val)

        if seller_in.id_number:
            user.id_number = seller_in.id_number
        if seller_in.bank_account_number:
            user.bank_account_number = seller_in.bank_account_number

        # Create new seller profile with only specific fields
        db_seller = Seller(
            user_id=user_id,
            latitude=seller_data.get('latitude'),
            longitude=seller_data.get('longitude'),
            photo_verified=seller_data.get('photo_verified', False),
            profile_status="Pending"
        )

        db.add(db_seller)
        db.commit()
        db.refresh(db_seller)
        return db_seller

    def get_current_seller(self, db: Session, user_id: int) -> Optional[Seller]:
        return db.query(Seller).filter(Seller.user_id == user_id).first()

    def update_profile(self, db: Session, user_id: int, seller_in: SellerUpdate) -> Seller:
        db_seller = self.get_current_seller(db, user_id)
        if not db_seller:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Seller profile not found"
            )

        update_data = seller_in.dict(exclude_unset=True, exclude={"id_number", "bank_account_number"})
        
        user = db_seller.user
        identity_fields = [
            "first_name", "middle_name", "last_name", "gender", "mobile_number",
            "education_level", "preferred_language", "date_of_birth",
            "country", "state", "district", "village", "pincode", "address",
            "photo_url", "id_type", "id_number", "id_document_url",
            "ifsc_code", "bank_name", "bank_account_number", "payout_enabled", "bank_verified", "blank_check_url"
        ]

        for field, value in update_data.items():
            if field == "mobile_number" and not str(value).strip():
                continue
            if hasattr(value, "value"):
                value = value.value
            if field in identity_fields:
                setattr(user, field, value)
            elif hasattr(db_seller, field):
                setattr(db_seller, field, value)

        if seller_in.id_number:
            user.id_number = seller_in.id_number
            update_data['id_number'] = seller_in.id_number
        if seller_in.bank_account_number:
            user.bank_account_number = seller_in.bank_account_number
            update_data['bank_account_number'] = seller_in.bank_account_number

        # Cascade shared fields to other roles (Write-Through Cache)
        from app.services.kyc_sync_service import sync_shared_fields
        sync_shared_fields(db, user_id, update_data, source_role='seller')

        # If previously rejected, reset status to Pending to allow re-review and clear rejection data
        if db_seller.profile_status == "Rejected":
            db_seller.profile_status = "Pending"
            db_seller.rejection_reason = None
            user.id_verified = False

        db_seller.updated_at = func.now()
        db.commit()
        db.refresh(db_seller)
        
        # Emit Admin Notification if profile has document but is not verified
        if db_seller.id_document_url and db_seller.blank_check_url and not db_seller.id_verified:
            try:
                from app.services.notification_service import notification_service
                notification_service.emit_admin_notification(
                    db,
                    f"📋 New KYC Submission: Seller ID {db_seller.seller_id}",
                    "ADMIN_KYC_SUBMISSION",
                    "/admin/dashboard?tab=sellers"
                )
            except Exception as e:
                print(f"Warning: Failed to send Seller KYC notification: {e}")
                
        return db_seller

    async def verify_face(self, db: Session, user_id: int, photo_bytes: bytes, selfie_bytes: bytes, photo_filename: str = "photo.jpg", selfie_filename: str = "selfie.jpg") -> dict:
        seller = self.get_current_seller(db, user_id)

        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                response = await client.post(
                    settings.FACERECO_API_URL,
                    files={
                        "img1": (photo_filename, photo_bytes, "image/jpeg"),
                        "img2": (selfie_filename, selfie_bytes, "image/jpeg"),
                    },
                )

            if response.status_code == 500:
                try:
                    error_data = response.json()
                    if error_data.get("no_face") or "no face" in str(response.text).lower():
                        return {
                            "matched": False,
                            "confidence": "0%",
                            "status": "Error",
                            "no_face": True,
                            "error_msg": "No face detected in one of the images.",
                            "photo_verified": False,
                        }
                except Exception:
                    pass

            response.raise_for_status()
            data = response.json()
        except httpx.TimeoutException:
            raise HTTPException(status_code=504, detail="Face recognition model is waking up. Please wait 1-2 mins and try again.")
        except httpx.HTTPStatusError as e:
            msg = str(e)
            try:
                msg = e.response.json().get("detail", msg)
            except Exception:
                pass
            return {
                "matched": False,
                "confidence": "0%",
                "status": "Error",
                "error_msg": msg,
                "photo_verified": False,
            }
        except Exception as e:
            return {
                "matched": False,
                "confidence": "0%",
                "status": "Error",
                "error_msg": str(e),
                "photo_verified": False,
            }

        matched: bool = data.get("verified", False) is True
        confidence: str = data.get("confidence", "0%")
        
        if seller:
            seller.photo_verified = matched
            seller.face_confidence = confidence
            
            # If previously rejected, allow re-review
            if seller.profile_status == "Rejected":
                seller.profile_status = "Pending"
                seller.rejection_reason = None
                seller.id_verified = False
                
            db.commit()

        return {
            "matched": matched,
            "confidence": confidence,
            "status": data.get("status", "Match" if matched else "No Match"),
            "photo_verified": matched,
        }

    def delete_profile(self, db: Session, user_id: int):
        db_seller = self.get_current_seller(db, user_id)
        if db_seller:
            db.delete(db_seller)
            db.commit()

seller_service = SellerService()

