from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from app.models.delivery import Delivery as DeliveryModel

class DeliveryRepository:
    def get_by_id(self, db: Session, delivery_id: UUID) -> Optional[DeliveryModel]:
        return db.query(DeliveryModel).filter(DeliveryModel.id == delivery_id).first()

    def get_by_order_id(self, db: Session, order_id: UUID) -> Optional[DeliveryModel]:
        return db.query(DeliveryModel).filter(DeliveryModel.order_id == order_id).first()

    def create(self, db: Session, obj_in: dict) -> DeliveryModel:
        db_obj = DeliveryModel(**obj_in)
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

delivery_repo = DeliveryRepository()
