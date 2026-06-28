from sqlalchemy.orm import Session, joinedload, selectinload
from typing import List, Optional
from uuid import UUID
from app.models.category import Category as CategoryModel

class CategoryRepository:
    def get_all_parents(self, db: Session):
        return db.query(CategoryModel).filter(CategoryModel.parent_id == None).options(
            selectinload(CategoryModel.children).selectinload(CategoryModel.children)
        ).all()

    def get_by_id(self, db: Session, category_id: UUID):
        return db.query(CategoryModel).filter(CategoryModel.id == category_id).first()

category_repo = CategoryRepository()

