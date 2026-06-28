from sqlalchemy.orm import Session
from app.models.buyer_address import BuyerAddress
from app.schemas.buyer_address import BuyerAddressCreate, BuyerAddressUpdate
from typing import List, Optional
from uuid import UUID

class BuyerAddressRepository:
    def get_by_buyer(self, db: Session, buyer_user_id: int) -> List[BuyerAddress]:
        return db.query(BuyerAddress).filter(BuyerAddress.buyer_id == buyer_user_id).all()

    def get(self, db: Session, address_id: UUID) -> Optional[BuyerAddress]:
        return db.query(BuyerAddress).filter(BuyerAddress.id == address_id).first()

    def create(self, db: Session, address_in: BuyerAddressCreate, buyer_user_id: int) -> BuyerAddress:
        # If this is set as default, unset others
        if address_in.is_default:
            db.query(BuyerAddress).filter(BuyerAddress.buyer_id == buyer_user_id).update({"is_default": False})
        
        db_obj = BuyerAddress(
            **address_in.dict(),
            buyer_id=buyer_user_id
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def update(self, db: Session, db_obj: BuyerAddress, address_in: BuyerAddressUpdate) -> BuyerAddress:
        update_data = address_in.dict(exclude_unset=True)
        
        if update_data.get("is_default"):
            db.query(BuyerAddress).filter(BuyerAddress.buyer_id == db_obj.buyer_id).update({"is_default": False})
            
        for field in update_data:
            setattr(db_obj, field, update_data[field])
        
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def delete(self, db: Session, db_obj: BuyerAddress) -> bool:
        db.delete(db_obj)
        db.commit()
        return True

buyer_address_repo = BuyerAddressRepository()
