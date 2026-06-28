from sqlalchemy.orm import Session, joinedload
from typing import List, Optional
from uuid import UUID
from app.models.order import Order as OrderModel
from app.models.listing import Listing as ListingModel
from app.models.product import Product as ProductModel

class OrderRepository:
    def get_order(self, db: Session, order_id: UUID) -> Optional[OrderModel]:
        return db.query(OrderModel).filter(OrderModel.id == order_id).first()

    def get_orders_by_buyer(self, db: Session, buyer_id: int):
        return db.query(OrderModel).options(
            joinedload(OrderModel.listing).joinedload(ListingModel.product).joinedload(ProductModel.category),
            joinedload(OrderModel.listing).joinedload(ListingModel.category)
        ).filter(OrderModel.buyer_id == buyer_id).all()

    def create(self, db: Session, obj_in: dict) -> OrderModel:
        db_obj = OrderModel(**obj_in)
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

order_repo = OrderRepository()
