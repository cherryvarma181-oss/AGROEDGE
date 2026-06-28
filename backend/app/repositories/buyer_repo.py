from sqlalchemy.orm import Session
from app.models.buyer import Buyer
from app.schemas.buyer import BuyerCreate, BuyerUpdate
from typing import Optional
from uuid import UUID

class BuyerRepository:
    def get_by_user_id(self, db: Session, user_id: int) -> Optional[Buyer]:
        return db.query(Buyer).filter(Buyer.user_id == user_id).first()

    def create(self, db: Session, buyer_in: BuyerCreate, user_id: int) -> Buyer:
        from app.models.user import User
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise ValueError("User not found")

        buyer_data = buyer_in.dict(exclude={"id_number", "bank_account_number"})
        
        identity_fields = [
            "first_name", "middle_name", "last_name", "gender", "mobile_number",
            "education_level", "preferred_language", "date_of_birth",
            "country", "state", "district", "village", "pincode", "city", "address",
            "photo_url", "id_type", "id_number", "id_document_url",
            "ifsc_code", "bank_name", "bank_account_number", "payout_enabled", "bank_verified", "blank_check_url"
        ]

        for field in identity_fields:
            if hasattr(buyer_in, field) and getattr(buyer_in, field) is not None:
                val = getattr(buyer_in, field)
                if hasattr(val, "value"):
                    val = val.value
                if field == "mobile_number" and not str(val).strip():
                    continue
                setattr(user, field, val)

        if buyer_in.id_number:
            user.id_number = buyer_in.id_number
        if buyer_in.bank_account_number:
            user.bank_account_number = buyer_in.bank_account_number

        db_obj = Buyer(
            user_id=user_id,
            latitude=buyer_data.get('latitude'),
            longitude=buyer_data.get('longitude'),
            photo_verified=buyer_data.get('photo_verified', False),
            buyer_type=buyer_data.get('buyer_type'),
            profile_status="Pending"
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def update(self, db: Session, db_obj: Buyer, buyer_in: BuyerUpdate) -> Buyer:
        update_data = buyer_in.dict(exclude_unset=True)
        if "mobile_number" in update_data:
            val = update_data["mobile_number"]
            if not val or not str(val).strip():
                update_data.pop("mobile_number")
        
        user = db_obj.user
        
        # Locking Logic: If ID is verified, prevent updating identity fields
        if user.id_verified:
            locked_fields = ["first_name", "last_name", "date_of_birth", "id_type", "id_number"]
            for field in locked_fields:
                if field in update_data:
                    update_data.pop(field)
                    
        identity_fields = [
            "first_name", "middle_name", "last_name", "gender", "mobile_number",
            "education_level", "preferred_language", "date_of_birth",
            "country", "state", "district", "village", "pincode", "city", "address",
            "photo_url", "id_type", "id_number", "id_document_url",
            "ifsc_code", "bank_name", "bank_account_number", "payout_enabled", "bank_verified", "blank_check_url"
        ]
        
        for field, value in update_data.items():
            if hasattr(value, "value"):
                value = value.value
            if field in identity_fields:
                if field == "id_number":
                    user.id_number = value
                elif field == "bank_account_number":
                    user.bank_account_number = value
                else:
                    setattr(user, field, value)
            elif hasattr(db_obj, field):
                setattr(db_obj, field, value)
        
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def update_verification_status(self, db: Session, db_obj: Buyer, **kwargs) -> Buyer:
        user = db_obj.user
        for field, value in kwargs.items():
            if field in ["id_verified"]:
                setattr(user, field, value)
            elif hasattr(db_obj, field):
                setattr(db_obj, field, value)
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

buyer_repo = BuyerRepository()
