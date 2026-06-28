from fastapi import APIRouter, Depends, Query
from app.services.intelligence_proxy import intelligence_proxy
from app.api.dependencies import get_current_user, get_current_user_optional
from app.models.user import User
from typing import Optional

router = APIRouter()


# ──────────────────────────────────────────────────────────
# 1. Farmer Smart Listing Price Verification
# ──────────────────────────────────────────────────────────
@router.post("/verify-listing-price")
async def verify_listing_price(
    product_name: str = Query(...),
    proposed_price_kg: float = Query(...),
    state: Optional[str] = Query(None),
    district: Optional[str] = Query(None),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """
    Check if a farmer's proposed listing price is viable
    against current market intelligence data.
    """
    # Prioritize explicitly passed location (e.g. from buyer profile), fallback to user profile, then default
    final_state = state or (current_user.state if current_user and getattr(current_user, 'state', None) else "Andhra Pradesh")
    final_district = district or (current_user.district if current_user and getattr(current_user, 'district', None) else "Vizianagaram")
    
    return await intelligence_proxy.check_price({
        "product_name": product_name,
        "state": final_state,
        "district": final_district,
        "proposed_price_kg": proposed_price_kg
    })


# ──────────────────────────────────────────────────────────
# 2. Top Crops / Demand Products for a Region
# ──────────────────────────────────────────────────────────
@router.get("/top-crops")
async def get_top_crops(current_user: User = Depends(get_current_user)):
    """Get the top 10 high-demand products for the logged-in user's region."""
    return await intelligence_proxy.get_demand_products({
        "country": "India",
        "state": current_user.state or "Andhra Pradesh",
        "district": current_user.district or "Vizianagaram"
    })


# ──────────────────────────────────────────────────────────
# 3. Future Trend Analysis for a Crop
# ──────────────────────────────────────────────────────────
@router.get("/predict-future/{product_name}")
async def predict_future_crop(
    product_name: str,
    state: Optional[str] = None,
    district: Optional[str] = None,
    current_user: User = Depends(get_current_user)
):
    """Predict 10-day future price and trend for a crop in the user's region or specified location."""
    return await intelligence_proxy.predict_future({
        "product_name": product_name,
        "state": state or current_user.state or "Andhra Pradesh",
        "district": district or current_user.district or "Vizianagaram",
        "timeframe_days": 10
    })


# ──────────────────────────────────────────────────────────
# 4. Global Market Dashboard (Instant DB Loads – Public)
# ──────────────────────────────────────────────────────────
@router.get("/global-trends")
async def get_global_trends(
    state: Optional[str] = None,
    district: Optional[str] = None,
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """Get instant historical demand trends for the global dashboard."""
    if current_user and not state and not district:
        state = current_user.state or "Andhra Pradesh"
        district = current_user.district or "Vizianagaram"
    return await intelligence_proxy.get_latest_demand_trends(state, district)


@router.get("/recent-prices")
async def get_recent_prices(
    state: Optional[str] = None,
    district: Optional[str] = None,
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """Get instant recent market price snapshots for the global dashboard."""
    if current_user and not state and not district:
        state = current_user.state or "Andhra Pradesh"
        district = current_user.district or "Vizianagaram"
    return await intelligence_proxy.get_latest_market_snapshots(state, district)


# ──────────────────────────────────────────────────────────
# 5. Rule-Based Market Decision (No LLM)
# ──────────────────────────────────────────────────────────
@router.get("/market-decision/{product_name}")
async def get_market_decision(
    product_name: str,
    current_user: User = Depends(get_current_user)
):
    """Get a rule-based Sell/Hold recommendation without LLM overhead."""
    return await intelligence_proxy.get_market_decision(
        product_name, 
        current_user.state or "Andhra Pradesh", 
        current_user.district or "Vizianagaram"
    )


# ──────────────────────────────────────────────────────────
# 6. Community Price Reporting
# ──────────────────────────────────────────────────────────
@router.post("/report-price")
async def report_local_price(
    product_name: str = Query(...),
    price_kg: float = Query(...),
    current_user: User = Depends(get_current_user)
):
    """Allow farmers to submit local market prices for community intelligence."""
    return await intelligence_proxy.submit_market_report({
        "farmer_id": str(current_user.id),
        "commodity": product_name,
        "state": current_user.state or "Andhra Pradesh",
        "district": current_user.district or "Vizianagaram",
        "price": price_kg
    })


# ──────────────────────────────────────────────────────────
# 7. Comprehensive Analysis
# ──────────────────────────────────────────────────────────
@router.post("/comprehensive-analysis")
async def comprehensive_analysis(
    payload: dict,
    current_user: User = Depends(get_current_user)
):
    """Full weighted analysis integrating forecasts, inventory, and preferences."""
    return await intelligence_proxy.get_comprehensive_analysis(payload)


# ──────────────────────────────────────────────────────────
# 8. Farmer Recommendation History
# ──────────────────────────────────────────────────────────
@router.get("/history")
async def get_my_history(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    current_user: User = Depends(get_current_user)
):
    """Get historical AI-generated recommendations for the current farmer."""
    return await intelligence_proxy.get_farmer_history(str(current_user.id), skip=skip, limit=limit)


# ──────────────────────────────────────────────────────────
# 9. AI Feedback (Thumbs Up / Down)
# ──────────────────────────────────────────────────────────
@router.patch("/feedback")
async def submit_ai_feedback(
    payload: dict,
    current_user: User = Depends(get_current_user)
):
    """Submit feedback (thumbs up/down) on an AI recommendation."""
    return await intelligence_proxy.submit_feedback(payload)
