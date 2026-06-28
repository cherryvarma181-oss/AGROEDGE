from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Optional
from app.api import dependencies
from app.repositories.pricing_repo import pricing_repo
from app.services.pricing_service import PricingService

router = APIRouter()

@router.get("/market")
def get_market_price(
    crop_name: str,
    location: str,
    db: Session = Depends(dependencies.get_db)
):
    """Fetch the latest market price for a crop at a location."""
    price_rec = pricing_repo.get_market_price(db, crop_name, location)
    if not price_rec:
        return {"market_price": 0, "status": "no_data"}
    
    suggestions = PricingService.get_price_suggestions(price_rec.market_price)
    return {
        "market_price": float(price_rec.market_price),
        "location": price_rec.location,
        "last_updated": price_rec.last_updated,
        "suggestions": suggestions
    }
