from sqlalchemy.orm import Session
from fastapi import HTTPException, UploadFile
from uuid import UUID
from typing import Optional
import httpx

from app.repositories.farmer_repo import farmer_repo
from app.schemas.farmer import FarmerCreate, FarmerUpdate
from app.models.farmer import Farmer, ProfileStatusEnum, KYCTierEnum
from app.config.settings import settings

class FarmerService:
    def get_current_farmer(self, db: Session, user_id: int) -> Optional[Farmer]:
        return farmer_repo.get_by_user_id(db, user_id)

    def create_profile(self, db: Session, farmer_in: FarmerCreate, user_id: int) -> Farmer:
        existing_farmer = farmer_repo.get_by_user_id(db, user_id)
        if existing_farmer:
            raise HTTPException(status_code=400, detail="Farmer profile already exists")
        
        # Determine initial status
        # In a real app, we might check if all required fields are present here, 
        # but Pydantic schemas enforce most of it.
        # Logic: Profile is marked "Completed" only if:
        # • All required fields filled (Valid via Schema)
        # • Photo verified (Handled separately)
        # • ID type selected (Valid via Schema)
        # • ID document uploaded (Handled separately)
        # • At least one crop selected (Valid via Schema)
        
        farmer = farmer_repo.create(db, farmer_in, user_id)
        self.update_profile_status(db, farmer)

        # ── Write identity back to master User table ──
        from app.services.kyc_sync_service import sync_identity_to_user
        sync_identity_to_user(db, user_id, farmer_in.dict())
        db.commit()

        return farmer

    def update_profile(self, db: Session, user_id: int, farmer_in: FarmerUpdate) -> Farmer:
        farmer = self.get_current_farmer(db, user_id)
        if not farmer:
            raise HTTPException(status_code=404, detail="Farmer profile not found")
        
        from app.services.kyc_sync_service import sync_shared_fields
        update_data = farmer_in.dict(exclude_unset=True)
        
        farmer = farmer_repo.update(db, farmer, farmer_in)
        
        # Cascade shared fields to other roles (Write-Through Cache)
        sync_shared_fields(db, user_id, update_data, source_role='farmer')
        
        self.update_profile_status(db, farmer)
        return farmer

    async def verify_face(self, db: Session, user_id: int, photo_bytes: bytes, selfie_bytes: bytes, photo_filename: str = "photo.jpg", selfie_filename: str = "selfie.jpg") -> dict:
        farmer = self.get_current_farmer(db, user_id)
        # Note: We allow farmer to be None for new users setting up their profile

        # Call the 3rd party face similarity API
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
            # Mask timeout log

            raise HTTPException(status_code=504, detail="Face recognition service timed out. Please try again.")
        except httpx.HTTPStatusError as e:
            # Mask status error log

            if e.response.status_code == 500:
                body = e.response.text.lower()
                if "no face" in body:
                    # Silent error handling

                    return {
                        "matched": False,
                        "confidence": "0%",
                        "status": "Error",
                        "no_face": True,
                        "error_msg": "No face detected in one of the images.",
                        "photo_verified": False,
                    }

            raise HTTPException(status_code=502, detail=f"Face recognition service error: {str(e)}")
        except httpx.HTTPError as e:
            # Mask general HTTP error

            raise HTTPException(status_code=502, detail=f"Face recognition service error: {str(e)}")

        # Handle API-level errors returned in the body (e.g. 'No face detected')
        if "detail" in data:
            msg = str(data["detail"])
            no_face = "no face" in msg.lower()
            return {
                "matched": False,
                "confidence": "0%",
                "status": "Error",
                "no_face": no_face,
                "error_msg": "No face detected in one of the images." if no_face else msg,
                "photo_verified": False,
            }

        matched: bool = data.get("verified", False) is True
        confidence: str = data.get("confidence", "0%")
        status_text: str = data.get("status", "Match" if matched else "No Match")

        # Persist to DB only if profile exists
        if farmer:
            farmer_repo.update_verification_status(
                db, farmer, 
                photo_verified=matched,
                face_confidence=confidence
            )
            self.update_profile_status(db, farmer)

        return {
            "matched": matched,
            "confidence": confidence,
            "status": status_text,
            "distance": data.get("distance"),
            "photo_verified": matched,
        }

    def update_profile_status(self, db: Session, farmer: Farmer):
        """
        Checks completion criteria and updates status and tier.
        """
        is_complete = (
            farmer.photo_verified and
            farmer.id_type is not None and
            farmer.id_document_url is not None and
            farmer.blank_check_url is not None and
            len(farmer.crop_experiences) > 0
        )
        
        new_status = ProfileStatusEnum.COMPLETED if is_complete else ProfileStatusEnum.INCOMPLETE
        
        # If farmer was previously rejected and is now re-submitting, clear rejection data
        if farmer.profile_status == "Rejected" and new_status != ProfileStatusEnum.COMPLETED:
            # Keep as Incomplete (awaiting re-review) and clear rejection reason
            farmer.rejection_reason = None
            farmer.id_verified = False
        elif farmer.profile_status == "Rejected" and new_status == ProfileStatusEnum.COMPLETED:
            # Profile is complete again after re-upload, clear rejection and await re-review
            farmer.rejection_reason = None
            farmer.id_verified = False
            
        # Emit Admin Notification if profile just became completed and needs verification
        if new_status == ProfileStatusEnum.COMPLETED and not farmer.id_verified:
            try:
                from app.services.notification_service import notification_service
                notification_service.emit_admin_notification(
                    db,
                    f"📋 New KYC Submission: Farmer ID {farmer.farmer_id}",
                    "ADMIN_KYC_SUBMISSION",
                    "/admin/dashboard?tab=farmers"
                )
            except Exception as e:
                print(f"Warning: Failed to send Farmer KYC notification: {e}")
        
        # Simple tier logic
        new_tier = KYCTierEnum.BASIC
        if new_status == ProfileStatusEnum.COMPLETED:
            if farmer.id_verified:
                 new_tier = KYCTierEnum.VERIFIED
                 # Add premium logic here if needed
        
        farmer_repo.update_verification_status(
            db, farmer, 
            profile_status=new_status,
            kyc_tier=new_tier
        )

        # Initialize Wallet if profile is completed and no wallet exists
        if new_status == ProfileStatusEnum.COMPLETED:
            from app.models.wallet import FarmerWallet
            existing_wallet = db.query(FarmerWallet).filter(FarmerWallet.farmer_id == farmer.farmer_id).first()
            if not existing_wallet:
                # Silent initialization

                new_wallet = FarmerWallet(farmer_id=farmer.farmer_id)
                db.add(new_wallet)
                db.commit()
    # def delete_profile(self, db: Session, user_id: int):
    #     farmer = self.get_current_farmer(db, user_id)

    #     if not farmer:
    #         raise HTTPException(
    #             status_code=status.HTTP_404_NOT_FOUND,
    #             detail="Farmer profile not found"
    #         )

    #     db.delete(farmer)
    #     db.commit()
    def delete_profile(self, db: Session, user_id: int):
        farmer = self.get_current_farmer(db, user_id)
        if not farmer:
            raise HTTPException(status_code=404, detail="Farmer profile not found")
        db.delete(farmer)
        db.commit()
farmer_service = FarmerService()
