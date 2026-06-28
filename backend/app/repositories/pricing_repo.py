from sqlalchemy.orm import Session
from typing import List, Optional
from app.models.pricing import MarketPrice, CategoryRule

class PricingRepository:
    def get_market_price(self, db: Session, crop_name: str, location: str):
        return db.query(MarketPrice).filter(
            MarketPrice.crop_name == crop_name,
            MarketPrice.location == location
        ).order_by(MarketPrice.last_updated.desc()).first()

    def get_category_rules(self, db: Session):
        return db.query(CategoryRule).all()

pricing_repo = PricingRepository()
