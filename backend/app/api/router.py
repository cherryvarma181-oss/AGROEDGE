from fastapi import APIRouter
from app.api.v1 import (
    auth_router,
    admin_router,
    user_router,
    farmer_router,
    buyer_router,
    seller_router,
    transporter_router,
    crops_router,
    category_router,
    listing_router,
    auction_router,
    bid_router,
    order_router,
    delivery_router,
    logistics_router,
    pricing_router,
    wallet_router,
    notification_router,
    otp_router,
    kyc_router,
    wishlist_router,
    market_router,
    certification_router,
    review_router,
    address_router,
    ws_router,
    credit_score_router,
    dispute_router,
    market_intelligence_router,
    storage_router
)
api_router = APIRouter()

api_router.include_router(auth_router.router, prefix="/auth", tags=["auth"])
api_router.include_router(admin_router.router, prefix="/admin", tags=["admin"])
api_router.include_router(user_router.router, prefix="/users", tags=["users"])
api_router.include_router(farmer_router.router, prefix="/farmers", tags=["farmers"])
api_router.include_router(buyer_router.router, prefix="/buyers", tags=["buyers"])
api_router.include_router(seller_router.router, prefix="/sellers-profile", tags=["sellers-profile"])
api_router.include_router(transporter_router.router, prefix="/transporters", tags=["transporters"])
api_router.include_router(crops_router.router, prefix="/crops", tags=["crops"])
api_router.include_router(category_router.router, prefix="/categories", tags=["categories"])
api_router.include_router(listing_router.router, prefix="/listings", tags=["listings"])
api_router.include_router(auction_router.router, prefix="/auctions", tags=["auctions"])
api_router.include_router(bid_router.router, prefix="/bids", tags=["bids"])
api_router.include_router(order_router.router, prefix="/orders", tags=["orders"])
api_router.include_router(delivery_router.router, prefix="/delivery", tags=["delivery"])
api_router.include_router(logistics_router.router, prefix="/logistics", tags=["logistics"])
api_router.include_router(pricing_router.router, prefix="/pricing", tags=["pricing"])
api_router.include_router(wallet_router.router, prefix="/wallet", tags=["wallet"])
api_router.include_router(notification_router.router, prefix="/notifications", tags=["notifications"])
api_router.include_router(otp_router.router, prefix="/otp", tags=["otp"])
api_router.include_router(kyc_router.router, prefix="/kyc", tags=["kyc"])
api_router.include_router(wishlist_router.router, prefix="/wishlist", tags=["wishlist"])
api_router.include_router(market_router.router, prefix="/market", tags=["market"])
api_router.include_router(certification_router.router, prefix="/certifications", tags=["certifications"])
api_router.include_router(review_router.router, prefix="/reviews", tags=["reviews"])
api_router.include_router(address_router.router, prefix="/addresses", tags=["addresses"])
api_router.include_router(ws_router.router, prefix="/ws", tags=["ws"])
api_router.include_router(credit_score_router.router, prefix="/credit", tags=["credit"])
api_router.include_router(dispute_router.router, tags=["disputes"])
api_router.include_router(market_intelligence_router.router, prefix="/market-intelligence", tags=["market-intelligence"])
api_router.include_router(storage_router.router, prefix="/storage", tags=["storage"])
