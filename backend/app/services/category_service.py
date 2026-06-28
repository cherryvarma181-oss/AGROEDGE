from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from app.repositories.category_repo import category_repo

class CategoryService:
    def get_categories(self, db: Session):
        return category_repo.get_all_parents(db)

category_service = CategoryService()
