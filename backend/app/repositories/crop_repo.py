from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from app.models.product import Product as ProductModel

class CropRepository:
    def get_all(self, db: Session):
        return db.query(ProductModel).all()

    def get_by_category(self, db: Session, category_id: UUID):
        return db.query(ProductModel).filter(ProductModel.category_id == category_id).all()

crop_repo = CropRepository()
