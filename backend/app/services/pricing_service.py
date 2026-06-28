from decimal import Decimal
from typing import Dict, Any, Optional
from app.models.listing import Listing
from app.models.pricing import MarketPrice, CategoryRule

class PricingService:
    @staticmethod
    def calculate_final_price(
        base_price: Decimal,
        seller_discount_percent: Decimal,
        buyer_visible_discount_percent: Optional[Decimal] = None
    ) -> Dict[str, Decimal]:
        """
        Calculates the final buyer price and platform components.
        Final Price = Base Price - Buyer Visible Discount (%)
        Platform Margin = Seller Discount - Buyer Visible Discount
        """
        # If buyer discount is not specified, it's the same as seller discount
        if buyer_visible_discount_percent is None:
            buyer_visible_discount_percent = seller_discount_percent

        discount_amount = base_price * (buyer_visible_discount_percent / Decimal("100"))
        final_price = base_price - discount_amount
        
        # Internal platform logic
        farmer_gets = base_price * (Decimal("1") - (seller_discount_percent / Decimal("100")))
        platform_gets = final_price - farmer_gets

        return {
            "final_price": final_price,
            "farmer_gets": farmer_gets,
            "platform_gets": platform_gets,
            "total_discount_percent": buyer_visible_discount_percent,
            "platform_margin_percent": seller_discount_percent - buyer_visible_discount_percent
        }

    @staticmethod
    def validate_price_limit(
        base_price: Decimal,
        market_price: Decimal,
        limit_percent: Decimal
    ) -> bool:
        """
        Validates if the base price is within the allowed market price limit.
        max_price = market_price + (market_price * limit_percent / 100)
        """
        max_price = market_price + (market_price * limit_percent / Decimal("100"))
        return base_price <= max_price

    @staticmethod
    def get_price_suggestions(market_price: Decimal) -> Dict[str, Decimal]:
        """
        Provides recommended price range based on market price.
        """
        recommended_min = market_price * Decimal("1.05")
        recommended_max = market_price * Decimal("1.30")
        return {
            "recommended_min": recommended_min,
            "recommended_max": recommended_max
        }
