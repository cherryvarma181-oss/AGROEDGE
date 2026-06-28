from sqlalchemy.orm import Session
from fastapi import HTTPException
import httpx
import os
import uuid
from typing import Optional
from app.repositories.buyer_repo import buyer_repo
from app.schemas.buyer import BuyerCreate, BuyerUpdate
from app.schemas.buyer_address import BuyerAddressCreate, BuyerAddressUpdate
from app.models.buyer import Buyer
from app.models.buyer_address import BuyerAddress
from app.repositories.buyer_address_repo import buyer_address_repo
from app.config.settings import settings

class BuyerService:
    def get_profile(self, db: Session, user_id: int) -> Optional[Buyer]:
        return buyer_repo.get_by_user_id(db, user_id)

    def create_profile(self, db: Session, buyer_in: BuyerCreate, user_id: int) -> Buyer:
        buyer = buyer_repo.create(db, buyer_in, user_id)

        # ── Write identity back to master User table ──
        from app.services.kyc_sync_service import sync_identity_to_user
        sync_identity_to_user(db, user_id, buyer_in.dict())
        db.commit()

        return buyer

    def update_profile(self, db: Session, user_id: int, buyer_in: BuyerUpdate) -> Buyer:
        buyer = self.get_profile(db, user_id)
        if not buyer:
            raise HTTPException(status_code=404, detail="Buyer profile not found")
            
        update_data = buyer_in.dict(exclude_unset=True)
        buyer = buyer_repo.update(db, buyer, buyer_in)
        
        # Cascade shared fields to other roles (Write-Through Cache)
        from app.services.kyc_sync_service import sync_shared_fields
        sync_shared_fields(db, user_id, update_data, source_role='buyer')
        
        self.update_profile_status(db, buyer)
        return buyer

    def save_upload(self, upload_file, folder="buyers"):
        from app.services.storage_service import storage_service
        return storage_service.upload_file(upload_file, folder=folder)


    async def verify_face(self, db: Session, user_id: int, photo_bytes: bytes, selfie_bytes: bytes, photo_filename: str = "photo.jpg", selfie_filename: str = "selfie.jpg") -> dict:
        buyer = self.get_profile(db, user_id)
        # Note: We allow buyer to be None for new users setting up their profile

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.post(
                    settings.FACERECO_API_URL,
                    files={
                        "img1": (photo_filename, photo_bytes, "image/jpeg"),
                        "img2": (selfie_filename, selfie_bytes, "image/jpeg"),
                    },
                )
            response.raise_for_status()
            data = response.json()
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"Face recognition service error: {str(e)}")

        matched = data.get("verified", False) is True
        confidence = data.get("confidence", "0%")

        if buyer:
            buyer_repo.update_verification_status(
                db, buyer, 
                photo_verified=matched,
                face_confidence=confidence
            )
            self.update_profile_status(db, buyer)

        return {
            "matched": matched,
            "confidence": confidence,
            "photo_verified": matched,
        }

    def update_profile_status(self, db: Session, buyer: Buyer):
        """
        Checks completion criteria and updates status.
        Rejected status is reset to Pending on any update.
        """
        is_complete = (
            buyer.photo_verified and
            buyer.id_type is not None and
            buyer.id_document_url is not None and
            buyer.blank_check_url is not None
        )
        
        # If status was Rejected, reset it to Pending and clear reason
        # This allows the buyer to resubmit documents and notify admin
        # If status was Rejected, reset it to Pending and clear reason
        # This allows the buyer to resubmit documents and notify admin
        if buyer.profile_status == "Rejected":
            buyer_repo.update_verification_status(
                db, buyer,
                profile_status="Pending",
                rejection_reason=None,
                id_verified=False
            )
        elif is_complete and buyer.profile_status != "Completed":
            # Profile newly completed but not verified
            if not buyer.id_verified and buyer.profile_status != "Pending":
                buyer_repo.update_verification_status(db, buyer, profile_status="Pending")
                
        # Emit Admin Notification if profile is pending verification
        if buyer.profile_status == "Pending" and not buyer.id_verified:
            try:
                from app.services.notification_service import notification_service
                notification_service.emit_admin_notification(
                    db,
                    f"📋 New KYC Submission: Buyer ID {buyer.buyer_id}",
                    "ADMIN_KYC_SUBMISSION",
                    "/admin/dashboard?tab=buyers"
                )
            except Exception as e:
                print(f"Warning: Failed to send Buyer KYC notification: {e}")

    # Address Management
    def get_addresses(self, db: Session, user_id: int) -> list[BuyerAddress]:
        return buyer_address_repo.get_by_buyer(db, user_id)

    def add_address(self, db: Session, user_id: int, address_in: BuyerAddressCreate) -> BuyerAddress:
        return buyer_address_repo.create(db, address_in, user_id)

    def update_address(self, db: Session, user_id: int, address_id: uuid.UUID, address_in: BuyerAddressUpdate) -> BuyerAddress:
        address = buyer_address_repo.get(db, address_id)
        if not address or address.buyer_id != user_id:
            raise HTTPException(status_code=404, detail="Address not found")
        return buyer_address_repo.update(db, address, address_in)

    def delete_address(self, db: Session, user_id: int, address_id: uuid.UUID) -> bool:
        address = buyer_address_repo.get(db, address_id)
        if not address or address.buyer_id != user_id:
            raise HTTPException(status_code=404, detail="Address not found")
        return buyer_address_repo.delete(db, address)

buyer_service = BuyerService()
