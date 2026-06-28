from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from app.repositories.crop_repo import crop_repo

class CropService:
    def get_crops(self, db: Session, category_id: Optional[UUID] = None):
        if category_id:
            return crop_repo.get_by_category(db, category_id)
        return crop_repo.get_all(db)

crop_service = CropService()
