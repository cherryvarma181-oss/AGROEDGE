from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Optional
from uuid import UUID
from app.api import dependencies
from app.services.crop_service import crop_service
from app.schemas.category_product import Product

router = APIRouter()

@router.get("/", response_model=List[Product])
def get_crops(
    category_id: Optional[UUID] = None,
    db: Session = Depends(dependencies.get_db)
):
    """Fetch all crops (products) with optional category filter."""
    return crop_service.get_crops(db, category_id)
