from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from app.api import dependencies
from app.services.category_service import category_service
from app.schemas.category_product import Category

router = APIRouter()

@router.get("/", response_model=List[Category], response_model_exclude={"slug", "icon_url", "is_active"})
def get_categories(db: Session = Depends(dependencies.get_db)):
    """Fetch all top-level categories with children."""
    return category_service.get_categories(db)
