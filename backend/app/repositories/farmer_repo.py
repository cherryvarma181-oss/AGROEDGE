from sqlalchemy.orm import Session
from sqlalchemy import select
from typing import Optional, List
from uuid import UUID

from app.models.farmer import Farmer, FarmerCropExperience, ProfileStatusEnum, KYCTierEnum
from app.schemas.farmer import FarmerCreate, FarmerUpdate

class FarmerRepository:
    def get_by_user_id(self, db: Session, user_id: int) -> Optional[Farmer]:
        return db.query(Farmer).filter(Farmer.user_id == user_id).first()

    def get_by_id(self, db: Session, farmer_id: UUID) -> Optional[Farmer]:
        return db.query(Farmer).filter(Farmer.farmer_id == farmer_id).first()

    def create(self, db: Session, farmer_in: FarmerCreate, user_id: int) -> Farmer:
        from app.models.user import User
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise ValueError("User not found")

        # Extract and update Identity Fields directly on User model
        identity_fields = [
            "first_name", "middle_name", "last_name", "gender", "mobile_number",
            "education_level", "preferred_language", "date_of_birth",
            "country", "state", "district", "village", "pincode", "address",
            "photo_url", "id_type", "id_number", "id_document_url",
            "ifsc_code", "bank_name", "bank_account_number", "payout_enabled", "bank_verified", "blank_check_url"
        ]
        
        for field in identity_fields:
            if hasattr(farmer_in, field) and getattr(farmer_in, field) is not None:
                val = getattr(farmer_in, field)
                if hasattr(val, "value"):
                    val = val.value
                # Don't overwrite mobile_number if already exists and incoming is empty
                if field == "mobile_number" and not str(val).strip():
                    continue
                setattr(user, field, val)

        # Create main farmer object with ONLY Farmer-specific fields
        db_farmer = Farmer(
            user_id=user_id,
            farming_experience_years=farmer_in.farming_experience_years,
            latitude=farmer_in.latitude,
            longitude=farmer_in.longitude,
            total_landholding=farmer_in.total_landholding,
            soil_test_history=farmer_in.soil_test_history,
            irrigation_type=farmer_in.irrigation_type,
            farming_type=farmer_in.farming_type,
            photo_verified=farmer_in.photo_verified,
            profile_status=ProfileStatusEnum.INCOMPLETE # Default
        )
        
        db.add(db_farmer)
        db.flush() # Flush to get farmer_id
        
        # Add crops
        if farmer_in.crops_familiar_with:
            for crop_name in farmer_in.crops_familiar_with:
                crop_exp = FarmerCropExperience(
                    farmer_id=db_farmer.farmer_id,
                    crop_name=crop_name
                )
                db.add(crop_exp)
        
        db.commit()
        db.refresh(db_farmer)
        return db_farmer

    def update(self, db: Session, db_farmer: Farmer, farmer_in: FarmerUpdate) -> Farmer:
        update_data = farmer_in.model_dump(exclude_unset=True)
        if "mobile_number" in update_data:
            val = update_data["mobile_number"]
            if not val or not str(val).strip():
                update_data.pop("mobile_number")
        
        # Handle crops
        if "crops_familiar_with" in update_data:
            db.query(FarmerCropExperience).filter(FarmerCropExperience.farmer_id == db_farmer.farmer_id).delete()
            new_crops = update_data.pop("crops_familiar_with")
            for crop_name in new_crops:
                crop_exp = FarmerCropExperience(
                    farmer_id=db_farmer.farmer_id,
                    crop_name=crop_name
                )
                db.add(crop_exp)
        
        user = db_farmer.user
        identity_fields = [
            "first_name", "middle_name", "last_name", "gender", "mobile_number",
            "education_level", "preferred_language", "date_of_birth",
            "country", "state", "district", "village", "pincode", "address",
            "photo_url", "id_type", "id_number", "id_document_url",
            "ifsc_code", "bank_name", "bank_account_number", "payout_enabled", "bank_verified", "blank_check_url"
        ]
        
        for field, value in update_data.items():
            if hasattr(value, "value"): 
                value = value.value
                
            if field in identity_fields:
                setattr(user, field, value)
            elif hasattr(db_farmer, field):
                setattr(db_farmer, field, value)

        db.commit()
        db.refresh(db_farmer)
        return db_farmer

    def update_verification_status(self, db: Session, db_farmer: Farmer, 
                                 photo_verified: Optional[bool] = None,
                                 id_verified: Optional[bool] = None,
                                 profile_status: Optional[ProfileStatusEnum] = None,
                                 kyc_tier: Optional[KYCTierEnum] = None) -> Farmer:
        if photo_verified is not None:
            db_farmer.photo_verified = photo_verified
        if id_verified is not None:
            db_farmer.user.id_verified = id_verified
        if profile_status is not None:
            db_farmer.profile_status = profile_status.value
        if kyc_tier is not None:
            db_farmer.kyc_tier = kyc_tier.value
            
        db.commit()
        db.refresh(db_farmer)
        return db_farmer

farmer_repo = FarmerRepository()
