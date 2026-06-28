from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException, status, Request, Query
from sqlalchemy.orm import Session, joinedload, contains_eager
from datetime import datetime, timezone
from typing import Any, List, Optional
from sqlalchemy import func

from app.api.dependencies import get_db, get_current_admin
from app.models.user import User, AdminAuditLog
from app.models.farmer import Farmer
from app.models.seller import Seller
from app.models.buyer import Buyer
from app.models.transporter import TransporterProfile
from app.schemas.auction import AppSettingResponse, AppSettingUpdate
from app.models.participation_fee import ParticipationFee
from app.models.order import Order
from app.models.wallet import WalletTransaction
from app.models.setting import AppSetting
from app.models.commission_fee import CommissionFee
from app.models.listing import Listing as ListingModel
from app.services.notification_service import notification_service
from app.models.notification import Notification as NotificationModel
from app.models.review import Review
from app.schemas.admin import (
    AdminStats, FarmerSummary, BuyerSummary, SellerSummary, KycActionRequest, 
    AdminAuditLogResponse, RevenueResponse, ParticipationFeeRevenue, 
    CommissionFeeRevenue, ListingFeeUpdate, TransporterSummary, TaxRevenue,
    PaginatedResponse
)
from app.schemas.farmer import FarmerResponse
from app.schemas.buyer import BuyerResponse
from app.schemas.seller import SellerResponse
from app.schemas.transporter import TransporterResponse
from app.schemas.listing_bid import Listing
from app.schemas.admin import AdminOrderSummary
from app.config.settings import settings as settings_conf
from uuid import UUID
from decimal import Decimal

router = APIRouter()

@router.get("/delete-dummy-data")
def delete_dummy_data(db: Session = Depends(get_db)):
    try:
        from app.models.listing import Listing as ListingM
        from app.models.order import Order as OrderM
        from app.models.delivery import Delivery as DeliveryM
        from app.models.transporter_bid import TransporterBid
        
        listings = db.query(ListingM).filter(ListingM.title.ilike('%tomato%') | ListingM.title.ilike('%chilli%') | ListingM.title.ilike('%tamato%')).all()
        listing_ids = [l.id for l in listings]
        
        if not listing_ids:
            return {"message": "No matching listings found."}

        orders = db.query(OrderM).filter(OrderM.listing_id.in_(listing_ids)).all()
        order_ids = [o.id for o in orders]
        
        if order_ids:
            deliveries = db.query(DeliveryM).filter(DeliveryM.order_id.in_(order_ids)).all()
            delivery_ids = [d.id for d in deliveries]
            
            if delivery_ids:
                db.query(TransporterBid).filter(TransporterBid.delivery_id.in_(delivery_ids)).delete(synchronize_session=False)
                
            db.query(DeliveryM).filter(DeliveryM.order_id.in_(order_ids)).delete(synchronize_session=False)
            
            # Delete wallet transactions referencing these orders
            from app.models.wallet import WalletTransaction
            db.query(WalletTransaction).filter(WalletTransaction.order_id.in_(order_ids)).delete(synchronize_session=False)
            
            # Delete commission fees referencing these orders
            from app.models.commission_fee import CommissionFee
            db.query(CommissionFee).filter(CommissionFee.order_id.in_(order_ids)).delete(synchronize_session=False)
            
            # Delete reviews referencing these orders
            from app.models.review import Review
            db.query(Review).filter(Review.order_id.in_(order_ids)).delete(synchronize_session=False)
            
            db.query(OrderM).filter(OrderM.listing_id.in_(listing_ids)).delete(synchronize_session=False)
            
        # Delete listing dependencies
        from app.models.wishlist import Wishlist
        from app.models.pricing import Promotion
        from app.models.participation_fee import ParticipationFee
        from app.models.bid import Bid
        from app.models.auction_winner import AuctionWinner
        
        db.query(Wishlist).filter(Wishlist.listing_id.in_(listing_ids)).delete(synchronize_session=False)
        db.query(Promotion).filter(Promotion.listing_id.in_(listing_ids)).delete(synchronize_session=False)
        db.query(ParticipationFee).filter(ParticipationFee.listing_id.in_(listing_ids)).delete(synchronize_session=False)
        db.query(CommissionFee).filter(CommissionFee.listing_id.in_(listing_ids)).delete(synchronize_session=False)
        db.query(Bid).filter(Bid.listing_id.in_(listing_ids)).delete(synchronize_session=False)
        db.query(AuctionWinner).filter(AuctionWinner.listing_id.in_(listing_ids)).delete(synchronize_session=False)
        
        db.query(ListingM).filter(ListingM.id.in_(listing_ids)).delete(synchronize_session=False)
        
        db.commit()
        return {"message": "Successfully removed tomato and chilli items from the database. You can close this tab now."}
    except Exception as e:
        db.rollback()
        return {"error": str(e)}

@router.get("/settings/schema")
def get_settings_schema(
    admin: User = Depends(get_current_admin)
) -> Any:
    """Get the UI schema for the settings dashboard."""
    return {
        "tabs": [
            {
                "id": "fees",
                "label": "Fees & Margins",
                "settings": [
                    {
                        "key": "auction_participation_fee_percent",
                        "title": "Participation Fee (%)",
                        "desc": "Negative fees represent rewards given to participating buyers from platform funds.",
                        "type": "number",
                        "defaultVal": "1.0",
                        "options": [-10, -5, 0, 1.0, 2.0],
                        "min": -50,
                        "max": 50,
                        "step": "0.1",
                        "colorClass": "blue"
                    },
                    {
                        "key": "commission_fee_percent",
                        "title": "Commission Fee (%)",
                        "desc": "Global commission rate. Negative values represent platform incentives given to sellers.",
                        "type": "number",
                        "defaultVal": "5.0",
                        "options": [-5, -2, 2.0, 5.0, 10.0],
                        "min": -50,
                        "max": 50,
                        "step": "0.1",
                        "colorClass": "orange"
                    },
                    {
                        "key": "promotion_margin_percent",
                        "title": "Promotion Margin Fee (%)",
                        "desc": "Platform margin taken from the seller's discount when they activate 'Boost Visibility'.",
                        "type": "number",
                        "defaultVal": "4.0",
                        "options": [0.0, 2.0, 4.0, 8.0, 10.0],
                        "min": 0,
                        "max": 100,
                        "step": "0.1",
                        "colorClass": "emerald"
                    },
                    {
                        "key": "platform_fee_percent",
                        "title": "Platform Service Fee (%)",
                        "desc": "Platform Service Fee percentage charged on transactions.",
                        "type": "number",
                        "defaultVal": "1.0",
                        "options": [0.0, 0.5, 1.0, 2.0, 5.0],
                        "min": 0,
                        "max": 20,
                        "step": "0.1",
                        "colorClass": "green"
                    },
                    {
                        "key": "platform_margin_limit_percent",
                        "title": "Platform Margin Limit (%)",
                        "desc": "Maximum allowed platform margin (Seller Discount - Buyer Discount). Protects pricing fairness.",
                        "type": "number",
                        "defaultVal": "10.0",
                        "options": [5.0, 10.0, 15.0, 20.0, 30.0],
                        "min": 0,
                        "max": 50,
                        "step": "0.1",
                        "colorClass": "rose"
                    }
                ]
            },
            {
                "id": "auction_limits",
                "label": "Auction Bid Limits",
                "settings": [
                    {
                        "key": "auction_min_bid_percentage",
                        "title": "Minimum Bid (%)",
                        "desc": "Minimum allowed bid as a percentage of the listing's starting bid (base price). E.g. 50 means buyers can bid from 50% of the base price.",
                        "type": "number",
                        "defaultVal": "50.0",
                        "options": [25, 50, 60, 75, 100],
                        "min": 1,
                        "max": 100,
                        "step": "1",
                        "colorClass": "cyan"
                    },
                    {
                        "key": "auction_max_bid_multiplier",
                        "title": "Maximum Bid (x Multiplier)",
                        "desc": "Maximum allowed bid as a multiplier of the listing's starting bid (base price). E.g. 2 means buyers can bid up to 2x the base price.",
                        "type": "number",
                        "defaultVal": "2.0",
                        "options": [1.5, 2, 3, 5, 10],
                        "min": 1,
                        "max": 100,
                        "step": "0.1",
                        "colorClass": "violet"
                    }
                ]
            },
            {
                "id": "taxes",
                "label": "Taxes (GST)",
                "settings": [
                    {
                        "key": "product_gst_percent",
                        "title": "Product GST (%)",
                        "desc": "Standard GST rate applied to agricultural products.",
                        "type": "number",
                        "defaultVal": "0.0",
                        "options": [0, 5, 12, 18, 28],
                        "min": 0,
                        "max": 100,
                        "step": "1",
                        "colorClass": "sky"
                    },
                    {
                        "key": "platform_gst_percent",
                        "title": "Platform Fee GST (%)",
                        "desc": "GST rate applied to Vaman Platform Service Fee.",
                        "type": "number",
                        "defaultVal": "18.0",
                        "options": [0, 5, 12, 18, 28],
                        "min": 0,
                        "max": 100,
                        "step": "1",
                        "colorClass": "green"
                    },
                    {
                        "key": "logistics_gst_percent",
                        "title": "Logistics & Delivery GST (%)",
                        "desc": "GST rate applied to Logistics & Delivery Fee.",
                        "type": "number",
                        "defaultVal": "5.0",
                        "options": [0, 5, 12, 18, 28],
                        "min": 0,
                        "max": 100,
                        "step": "1",
                        "colorClass": "green"
                    }
                ]
            },
            {
                "id": "timeouts",
                "label": "System Timeouts",
                "settings": [
                    {
                        "key": "payment_timeout_minutes",
                        "title": "Payment Timeout",
                        "unit": "min",
                        "desc": "Time limit for buyers to pay after a seller accepts their bid.",
                        "type": "number",
                        "defaultVal": "15",
                        "options": [5, 15, 30, 60, 1440],
                        "min": 1,
                        "max": 10000,
                        "step": "1",
                        "colorClass": "purple"
                    },
                    {
                        "key": "winner_confirmation_timeout_minutes",
                        "title": "Winner Confirmation Timeout",
                        "unit": "min",
                        "desc": "Time limit for auction winners to confirm their bid before it passes to the next rank.",
                        "type": "number",
                        "defaultVal": "5",
                        "options": [2, 5, 10, 15, 30],
                        "min": 1,
                        "max": 1440,
                        "step": "1",
                        "colorClass": "blue"
                    },
                    {
                        "key": "auto_confirm_delivery_hours",
                        "title": "Auto-Confirm Delivery",
                        "unit": "hrs",
                        "desc": "Time after which a DELIVERED order is automatically CONFIRMED if the buyer remains inactive.",
                        "type": "number",
                        "defaultVal": "48",
                        "options": [1, 2, 24, 48, 72],
                        "min": 1,
                        "max": 720,
                        "step": "1",
                        "colorClass": "amber"
                    }
                ]
            },
            {
                "id": "logistics",
                "label": "Logistics Engine",
                "settings": [
                    {
                        "key": "logistics_auto_assign_timeout_minutes",
                        "title": "Auto-Assign Window",
                        "unit": "min",
                        "desc": "Time allowed for a transporter to accept a priority job assignment.",
                        "type": "number",
                        "defaultVal": "0.5",
                        "options": [0.5, 1, 2, 5, 10],
                        "min": 0.1,
                        "max": 60,
                        "step": "0.1",
                        "colorClass": "blue"
                    },
                    {
                        "key": "logistics_veteran_bonus",
                        "title": "Veteran Bonus",
                        "unit": "sec",
                        "desc": "Extra head-start time given to top-tier transporters.",
                        "type": "number",
                        "defaultVal": "10",
                        "options": [0, 5, 10, 20, 30],
                        "min": 0,
                        "max": 120,
                        "step": "1",
                        "colorClass": "emerald"
                    },
                    {
                        "key": "logistics_broadcast_timeout_minutes",
                        "title": "Broadcast Duration",
                        "unit": "min",
                        "desc": "How long a job is broadcasted to all nearby transporters before opening for general bidding.",
                        "type": "number",
                        "defaultVal": "5",
                        "options": [1, 5, 15, 30, 60],
                        "min": 1,
                        "max": 120,
                        "step": "1",
                        "colorClass": "indigo"
                    },
                    {
                        "key": "logistics_movement_check_minutes",
                        "title": "Movement Threshold",
                        "unit": "min",
                        "desc": "Time allowed for a transporter to start moving after acceptance before auto-reassignment.",
                        "type": "number",
                        "defaultVal": "10",
                        "options": [5, 10, 15, 30, 60],
                        "min": 1,
                        "max": 120,
                        "step": "1",
                        "colorClass": "orange"
                    }
                ]
            },
            {
                "id": "disputes",
                "label": "Dispute SLA",
                "settings": [
                    {
                        "key": "premium_dispute_trust_score_threshold",
                        "title": "Premium Trust Score Min",
                        "unit": "pts",
                        "desc": "Minimum credit score required for buyers to qualify for the premium dispute window.",
                        "type": "number",
                        "defaultVal": "80",
                        "options": [50, 70, 80, 90, 95],
                        "min": 1,
                        "max": 100,
                        "step": "1",
                        "colorClass": "blue"
                    },
                    {
                        "key": "premium_dispute_order_value_threshold",
                        "title": "Premium Order Value Min",
                        "unit": "₹",
                        "desc": "Minimum order value required for buyers to qualify for the premium dispute window.",
                        "type": "number",
                        "defaultVal": "20000",
                        "options": [5000, 10000, 20000, 50000, 100000],
                        "min": 1,
                        "max": 1000000,
                        "step": "500",
                        "colorClass": "emerald"
                    },
                    {
                        "key": "premium_dispute_window_hours",
                        "title": "Premium Dispute Window (Hours)",
                        "unit": "hrs",
                        "desc": "Hours limit for premium buyers to raise a claim after actual delivery time.",
                        "type": "number",
                        "defaultVal": "24",
                        "options": [0, 12, 24, 48, 72],
                        "min": 0,
                        "max": 720,
                        "step": "1",
                        "colorClass": "indigo"
                    },
                    {
                        "key": "premium_dispute_window_minutes",
                        "title": "Premium Dispute Window (Minutes)",
                        "unit": "mins",
                        "desc": "Additional minutes limit for premium buyers.",
                        "type": "number",
                        "defaultVal": "0",
                        "options": [0, 15, 30, 45],
                        "min": 0,
                        "max": 59,
                        "step": "1",
                        "colorClass": "indigo"
                    },
                    {
                        "key": "standard_dispute_window_hours",
                        "title": "Standard Dispute Window (Hours)",
                        "unit": "hrs",
                        "desc": "Hours limit for standard buyers to raise a claim after actual delivery time.",
                        "type": "number",
                        "defaultVal": "12",
                        "options": [0, 6, 12, 24, 48],
                        "min": 0,
                        "max": 720,
                        "step": "1",
                        "colorClass": "orange"
                    },
                    {
                        "key": "standard_dispute_window_minutes",
                        "title": "Standard Dispute Window (Minutes)",
                        "unit": "mins",
                        "desc": "Additional minutes limit for standard buyers.",
                        "type": "number",
                        "defaultVal": "0",
                        "options": [0, 15, 30, 45],
                        "min": 0,
                        "max": 59,
                        "step": "1",
                        "colorClass": "orange"
                    }
                ]
            }
        ]
    }

@router.get("/settings", response_model=List[AppSettingResponse])
def get_settings(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Get all global application settings."""
    settings = db.query(AppSetting).all()
    
    # Initialize default if empty (for participation fee)
    has_fee_setting = any(s.key == "auction_participation_fee_percent" for s in settings)
    if not has_fee_setting:
        default_fee = AppSetting(
            key="auction_participation_fee_percent",
            value="1.0",
            description="Participation fee percentage for auctions (0.0 to 10.0)"
        )
        db.add(default_fee)
        db.commit()
        db.refresh(default_fee)
        settings.append(default_fee)
    
    has_commission_setting = any(s.key == "commission_fee_percent" for s in settings)
    if not has_commission_setting:
        default_commission = AppSetting(
            key="commission_fee_percent",
            value="5.0",
            description="Commission fee percentage for completed sales (0.0 to 10.0)"
        )
        db.add(default_commission)
        db.commit()
        db.refresh(default_commission)
        settings.append(default_commission)

    has_auction_min = any(s.key == "auction_min_bid_percentage" for s in settings)
    if not has_auction_min:
        default_auction_min = AppSetting(
            key="auction_min_bid_percentage",
            value="50.0",
            description="Minimum allowed bid as a percentage of the starting bid."
        )
        db.add(default_auction_min)
        db.commit()
        db.refresh(default_auction_min)
        settings.append(default_auction_min)

    has_auction_max = any(s.key == "auction_max_bid_multiplier" for s in settings)
    if not has_auction_max:
        default_auction_max = AppSetting(
            key="auction_max_bid_multiplier",
            value="2.0",
            description="Maximum allowed bid as a multiplier of the starting bid."
        )
        db.add(default_auction_max)
        db.commit()
        db.refresh(default_auction_max)
        settings.append(default_auction_max)
        
    has_promotion_setting = any(s.key == "promotion_margin_percent" for s in settings)
    if not has_promotion_setting:
        default_promotion = AppSetting(
            key="promotion_margin_percent",
            value="4.0",
            description="Fee percentage taken from seller discount when Boosting Visibility (0.0 to 20.0)"
        )
        db.add(default_promotion)
        db.commit()
        db.refresh(default_promotion)
        settings.append(default_promotion)
        
    has_timeout_setting = any(s.key == "payment_timeout_minutes" for s in settings)
    if not has_timeout_setting:
        default_timeout = AppSetting(
            key="payment_timeout_minutes",
            value="15",
            description="Time limit in minutes for buyers to pay after seller accepts bid (e.g. 15)"
        )
        db.add(default_timeout)
        db.commit()
        db.refresh(default_timeout)
        settings.append(default_timeout)
        
    has_conf_timeout_setting = any(s.key == "winner_confirmation_timeout_minutes" for s in settings)
    if not has_conf_timeout_setting:
        default_conf_timeout = AppSetting(
            key="winner_confirmation_timeout_minutes",
            value="5",
            description="Time limit in minutes for the winner to confirm their win (e.g. 5)"
        )
        db.add(default_conf_timeout)
        db.commit()
        db.refresh(default_conf_timeout)
        settings.append(default_conf_timeout)
        
    has_limit_setting = any(s.key == "platform_margin_limit_percent" for s in settings)
    if not has_limit_setting:
        default_limit = AppSetting(
            key="platform_margin_limit_percent",
            value="10.0",
            description="Maximum allowed platform margin percentage (0.0 to 50.0)"
        )
        db.add(default_limit)
        db.commit()
        db.refresh(default_limit)
        settings.append(default_limit)
        
    has_auto_confirm_setting = any(s.key == "auto_confirm_delivery_hours" for s in settings)
    if not has_auto_confirm_setting:
        default_auto_confirm = AppSetting(
            key="auto_confirm_delivery_hours",
            value="48",
            description="Time in hours after which a DELIVERED order is automatically CONFIRMED (e.g. 48)"
        )
        db.add(default_auto_confirm)
        db.commit()
        db.refresh(default_auto_confirm)
        settings.append(default_auto_confirm)
        
    has_platform_fee = any(s.key == "platform_fee_percent" for s in settings)
    if not has_platform_fee:
        default_pf = AppSetting(
            key="platform_fee_percent",
            value="1.0",
            description="Platform Service Fee percentage charged on transactions (0.0 to 20.0)"
        )
        db.add(default_pf)
        db.commit()
        db.refresh(default_pf)
        settings.append(default_pf)
        
    has_platform_gst = any(s.key == "platform_gst_percent" for s in settings)
    if not has_platform_gst:
        default_pgst = AppSetting(
            key="platform_gst_percent",
            value="18.0",
            description="GST rate applied to Vaman Platform Service Fee (0.0 to 100.0)"
        )
        db.add(default_pgst)
        db.commit()
        db.refresh(default_pgst)
        settings.append(default_pgst)
        
    has_logistics_gst = any(s.key == "logistics_gst_percent" for s in settings)
    if not has_logistics_gst:
        default_lgst = AppSetting(
            key="logistics_gst_percent",
            value="5.0",
            description="GST rate applied to Logistics & Delivery Fee (0.0 to 100.0)"
        )
        db.add(default_lgst)
        db.commit()
        db.refresh(default_lgst)
        settings.append(default_lgst)

    has_logistics_auto = any(s.key == "logistics_auto_assign_timeout_minutes" for s in settings)
    if not has_logistics_auto:
        default_logistics_auto = AppSetting(
            key="logistics_auto_assign_timeout_minutes",
            value="0.5",
            description="Time allowed for a transporter to accept an assignment."
        )
        db.add(default_logistics_auto)
        db.commit()
        db.refresh(default_logistics_auto)
        settings.append(default_logistics_auto)

    has_logistics_veteran = any(s.key == "logistics_veteran_bonus" for s in settings)
    if not has_logistics_veteran:
        default_logistics_veteran = AppSetting(
            key="logistics_veteran_bonus",
            value="30",
            description="Seconds bonus given to veteran transporters for assignments."
        )
        db.add(default_logistics_veteran)
        db.commit()
        db.refresh(default_logistics_veteran)
        settings.append(default_logistics_veteran)

    has_logistics_rating = any(s.key == "logistics_rating_bonus" for s in settings)
    if not has_logistics_rating:
        default_logistics_rating = AppSetting(
            key="logistics_rating_bonus",
            value="10",
            description="Seconds bonus given per star rating above 4."
        )
        db.add(default_logistics_rating)
        db.commit()
        db.refresh(default_logistics_rating)
        settings.append(default_logistics_rating)

    has_logistics_newbie = any(s.key == "logistics_newbie_penalty" for s in settings)
    if not has_logistics_newbie:
        default_logistics_newbie = AppSetting(
            key="logistics_newbie_penalty",
            value="60",
            description="Seconds penalty applied to new transporters."
        )
        db.add(default_logistics_newbie)
        db.commit()
        db.refresh(default_logistics_newbie)
        settings.append(default_logistics_newbie)
        
    has_product_gst = any(s.key == "product_gst_percent" for s in settings)
    if not has_product_gst:
        default_prod_gst = AppSetting(
            key="product_gst_percent",
            value="0.0",
            description="Standard GST rate applied to agricultural products (0.0 to 100.0)"
        )
        db.add(default_prod_gst)
        db.commit()
        db.refresh(default_prod_gst)
        settings.append(default_prod_gst)
        
    has_premium_score = any(s.key == "premium_dispute_trust_score_threshold" for s in settings)
    if not has_premium_score:
        default_pscore = AppSetting(key="premium_dispute_trust_score_threshold", value="80", description="Min score for premium dispute SLA")
        db.add(default_pscore)
        db.commit()
        db.refresh(default_pscore)
        settings.append(default_pscore)

    has_premium_value = any(s.key == "premium_dispute_order_value_threshold" for s in settings)
    if not has_premium_value:
        default_pvalue = AppSetting(key="premium_dispute_order_value_threshold", value="20000", description="Min order value for premium dispute SLA")
        db.add(default_pvalue)
        db.commit()
        db.refresh(default_pvalue)
        settings.append(default_pvalue)

    has_premium_hours = any(s.key == "premium_dispute_window_hours" for s in settings)
    if not has_premium_hours:
        default_phours = AppSetting(key="premium_dispute_window_hours", value="24", description="Premium dispute SLA limit in hours")
        db.add(default_phours)
        db.commit()
        db.refresh(default_phours)
        settings.append(default_phours)

    has_standard_hours = any(s.key == "standard_dispute_window_hours" for s in settings)
    if not has_standard_hours:
        default_shours = AppSetting(key="standard_dispute_window_hours", value="12", description="Standard dispute SLA limit in hours")
        db.add(default_shours)
        db.commit()
        db.refresh(default_shours)
        settings.append(default_shours)

    has_premium_minutes = any(s.key == "premium_dispute_window_minutes" for s in settings)
    if not has_premium_minutes:
        default_pminutes = AppSetting(key="premium_dispute_window_minutes", value="0", description="Premium dispute SLA limit in minutes")
        db.add(default_pminutes)
        db.commit()
        db.refresh(default_pminutes)
        settings.append(default_pminutes)

    has_standard_minutes = any(s.key == "standard_dispute_window_minutes" for s in settings)
    if not has_standard_minutes:
        default_sminutes = AppSetting(key="standard_dispute_window_minutes", value="0", description="Standard dispute SLA limit in minutes")
        db.add(default_sminutes)
        db.commit()
        db.refresh(default_sminutes)
        settings.append(default_sminutes)
        
    has_terms_farmer = any(s.key == "terms_farmer" for s in settings)
    if not has_terms_farmer:
        default_tfarmer = AppSetting(key="terms_farmer", value="By registering as a Farmer, you agree to provide accurate crop information and adhere to our platform guidelines. (Please update in Admin Dashboard)", description="Terms and conditions for farmers")
        db.add(default_tfarmer)
        db.commit()
        db.refresh(default_tfarmer)
        settings.append(default_tfarmer)

    has_terms_buyer = any(s.key == "terms_buyer" for s in settings)
    if not has_terms_buyer:
        default_tbuyer = AppSetting(key="terms_buyer", value="By registering as a Buyer, you agree to prompt payments and our dispute resolution policies. (Please update in Admin Dashboard)", description="Terms and conditions for buyers")
        db.add(default_tbuyer)
        db.commit()
        db.refresh(default_tbuyer)
        settings.append(default_tbuyer)

    has_terms_seller = any(s.key == "terms_seller" for s in settings)
    if not has_terms_seller:
        default_tseller = AppSetting(key="terms_seller", value="By registering as a Seller, you agree to fulfill orders on time and maintain quality standards. (Please update in Admin Dashboard)", description="Terms and conditions for sellers")
        db.add(default_tseller)
        db.commit()
        db.refresh(default_tseller)
        settings.append(default_tseller)

    has_terms_transporter = any(s.key == "terms_transporter" for s in settings)
    if not has_terms_transporter:
        default_ttransporter = AppSetting(key="terms_transporter", value="By registering as a Transporter, you agree to safely deliver goods within the required timeframe. (Please update in Admin Dashboard)", description="Terms and conditions for transporters")
        db.add(default_ttransporter)
        db.commit()
        db.refresh(default_ttransporter)
        settings.append(default_ttransporter)
        
    # Include Razorpay Key ID (Public)
    response_data = []
    for s in settings:
        response_data.append({
            "key": s.key,
            "value": s.value,
            "description": s.description
        })
    
    response_data.append({
        "key": "razorpay_key_id",
        "value": settings_conf.RAZORPAY_KEY_ID,
        "description": "Public Razorpay Key ID"
    })
        
    return response_data

@router.patch("/settings/{key}", response_model=AppSettingResponse)
def update_setting(
    background_tasks: BackgroundTasks,
    key: str,
    setting_in: AppSettingUpdate,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Update a specific global setting."""
    setting = db.query(AppSetting).filter(AppSetting.key == key).first()
    if not setting:
        raise HTTPException(status_code=404, detail="Setting not found")
    
    # Validation for participation fee
    if key == "auction_participation_fee_percent":
        try:
            val = float(setting_in.value)
            if not (-50.0 <= val <= 50.0):
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Fee must be a number between -50.0 and 50.0")
            
    if key == "commission_fee_percent":
        try:
            val = float(setting_in.value)
            if not (-50.0 <= val <= 50.0):
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Commission fee must be a number between -50.0 and 50.0")
            
    if key == "promotion_margin_percent":
        try:
            val = float(setting_in.value)
            if not (0.0 <= val <= 100.0):
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Promotion margin must be a number between 0.0 and 100.0")
            
    if key == "payment_timeout_minutes":
        try:
            val = int(setting_in.value)
            if val < 1:
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Payment timeout must be an integer > 0")
            
    if key == "winner_confirmation_timeout_minutes":
        try:
            val = int(setting_in.value)
            if val < 1:
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Confirmation timeout must be an integer > 0")

    if key == "platform_margin_limit_percent":
        try:
            val = float(setting_in.value)
            if not (0.0 <= val <= 50.0):
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Platform margin limit must be a number between 0.0 and 50.0")

    if key == "auto_confirm_delivery_hours":
        try:
            val = int(setting_in.value)
            if val < 1:
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Auto-confirm hours must be an integer > 0")

    if key == "platform_fee_percent":
        try:
            val = float(setting_in.value)
            if not (0.0 <= val <= 20.0):
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Platform Fee must be a number between 0.0 and 20.0")

    if key == "platform_gst_percent":
        try:
            val = float(setting_in.value)
            if not (0.0 <= val <= 100.0):
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Platform GST must be a number between 0.0 and 100.0")

    if key == "logistics_gst_percent":
        try:
            val = float(setting_in.value)
            if not (0.0 <= val <= 100.0):
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Logistics GST must be a number between 0.0 and 100.0")

    if key == "product_gst_percent":
        try:
            val = float(setting_in.value)
            if not (0.0 <= val <= 100.0):
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Product GST must be a number between 0.0 and 100.0")
            
    if key in ["premium_dispute_trust_score_threshold", "premium_dispute_window_hours", "standard_dispute_window_hours"]:
        try:
            val = int(setting_in.value)
            if val < 0:
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Value must be a positive integer")

    if key == "premium_dispute_order_value_threshold":
        try:
            val = float(setting_in.value)
            if val < 0:
                raise ValueError()
        except ValueError:
            raise HTTPException(status_code=400, detail="Threshold must be a positive number")
            
    old_val = setting.value
    setting.value = setting_in.value
    
    import json
    # Log the change as a structured diff
    log_admin_action(
        db=db,
        admin_id=admin.id,
        action_type="UPDATE_SETTING",
        target_user_id=None,
        ip=request.client.host if request.client else "unknown",
        old_value=json.dumps({"key": key, "value": old_val}),
        new_value=json.dumps({"key": key, "value": setting_in.value}),
        reason=f"Updated system setting {key}"
    )
    
    db.commit()
    db.refresh(setting)
    return setting

@router.get("/listings", response_model=List[Listing])
def get_all_listings(
    status: Optional[str] = None,
    price_type: Optional[str] = None,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    """List all auctions for management."""
    from sqlalchemy.orm import joinedload
    from app.models.product import Product
    from app.models.category import Category
    
    query = db.query(ListingModel).options(
        joinedload(ListingModel.product).joinedload(Product.category),
        joinedload(ListingModel.category),
        joinedload(ListingModel.seller).joinedload(User.farmer_profile),
        joinedload(ListingModel.seller).joinedload(User.seller_profile)
    )
    
    if status:
        query = query.filter(ListingModel.status == status)
    if price_type:
        query = query.filter(ListingModel.price_type == price_type)
        
    return query.order_by(ListingModel.created_at.desc()).all()

@router.get("/orders", response_model=List[AdminOrderSummary])
def get_orders_list(
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """List all orders for management with optional date filtering."""
    from sqlalchemy.orm import joinedload
    from app.models.order import Order
    from app.models.listing import Listing as ListingModel
    from app.models.delivery import Delivery
    from app.models.transporter import TransporterProfile
    from decimal import Decimal
    
    query = db.query(Order).options(
        joinedload(Order.buyer),
        joinedload(Order.listing).joinedload(ListingModel.seller),
        joinedload(Order.delivery).joinedload(Delivery.transporter).joinedload(TransporterProfile.user)
    )
    
    if start_date:
        query = query.filter(Order.created_at >= start_date)
    if end_date:
        query = query.filter(Order.created_at <= end_date)
        
    orders = query.order_by(Order.created_at.desc()).all()
    
    # Fetch active disputes for these orders
    from app.models.dispute import Dispute
    order_ids = [str(o.id) for o in orders]
    active_disputes_map = {}
    if order_ids:
        disputes = db.query(Dispute.order_id, Dispute.id).filter(
            Dispute.order_id.in_(order_ids),
            ~Dispute.status.startswith("RESOLVED")
        ).all()
        for d_order_id, d_id in disputes:
            active_disputes_map[str(d_order_id)] = d_id
    
    results = []
    for order in orders:
        buyer_name = order.buyer.computed_full_name if order.buyer else "Unknown Buyer"
        
        seller_name = "Unknown Seller"
        if order.listing and order.listing.seller:
            seller_name = order.listing.seller.computed_full_name
            
        transporter_name = None
        if order.delivery and order.delivery.transporter and order.delivery.transporter.user:
            transporter_name = order.delivery.transporter.user.computed_full_name
            
        total_amount = order.total_amount
        if total_amount is None:
            total_amount = order.total_price + (order.delivery_fee or Decimal("0.0"))
            
        str_order_id = str(order.id)
        has_active_dispute = str_order_id in active_disputes_map
        active_dispute_id = active_disputes_map.get(str_order_id)
            
        results.append({
            "id": order.id,
            "order_date": order.created_at,
            "buyer_name": buyer_name,
            "seller_name": seller_name,
            "transporter_name": transporter_name,
            "total_amount": total_amount,
            "status": order.status,
            "has_active_dispute": has_active_dispute,
            "active_dispute_id": active_dispute_id
        })
    return results

@router.patch("/listings/{listing_id}/fees", response_model=Listing)
def update_listing_fees(
    background_tasks: BackgroundTasks,
    listing_id: UUID,
    fee_update: ListingFeeUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    """Update fees for a specific auction."""
    listing = db.query(ListingModel).filter(ListingModel.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
        
    if fee_update.participation_fee_percent is not None:
        listing.participation_fee_percent = fee_update.participation_fee_percent
    if fee_update.commission_percent is not None:
        listing.commission_percent = fee_update.commission_percent
    if fee_update.winner_confirmation_timeout is not None:
        listing.winner_confirmation_timeout = fee_update.winner_confirmation_timeout
    if fee_update.payment_timeout is not None:
        listing.payment_timeout = fee_update.payment_timeout
        
    db.commit()
    db.refresh(listing)
    return listing

@router.post("/listings/{listing_id}/approve", response_model=Listing)
def approve_listing(
    background_tasks: BackgroundTasks,
    request: Request,
    listing_id: UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    """Approve a farmer/seller listing to make it ACTIVE."""
    listing = db.query(ListingModel).filter(ListingModel.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    
    if listing.status != "PENDING":
        raise HTTPException(status_code=400, detail=f"Cannot approve listing in {listing.status} status")

    old_status = listing.status
    
    now = datetime.now(timezone.utc)
    listing.rejection_reason = None # Clear any previous rejection reason
    
    # Check if this should be SCHEDULED or ACTIVE
    if listing.scheduled_start_time and listing.scheduled_start_time > now:
        listing.status = "SCHEDULED"
        from app.services.scheduler_service import scheduler_service
        scheduler_service.schedule_listing_activation(listing.id, listing.scheduled_start_time)
    else:
        listing.status = "ACTIVE"
        
        # If it's an auction, reset the start/end times so the full duration begins AFTER approval
        if listing.price_type == "AUCTION" and listing.auction_end_time:
            # Calculate duration based on scheduled_start_time or created_at fallback
            start_ref = listing.scheduled_start_time or listing.created_at
            if start_ref.tzinfo is None:
                start_ref = start_ref.replace(tzinfo=timezone.utc)
                
            end_ref = listing.auction_end_time
            if end_ref.tzinfo is None:
                end_ref = end_ref.replace(tzinfo=timezone.utc)
                
            duration = end_ref - start_ref
            
            # Reset times to start from now
            listing.scheduled_start_time = now
            listing.auction_end_time = now + duration
            
            from app.services.scheduler_service import scheduler_service
            scheduler_service.schedule_auction_timeout(listing.id, listing.auction_end_time)
        elif not listing.scheduled_start_time:
            # If no start time was set, default it to now for trackability
            listing.scheduled_start_time = now
    
    # Log Action
    log_admin_action(
        db, admin.id, "LISTING_APPROVE", listing.seller_user_id, request.client.host if request.client else "unknown",
        old_value=old_status, new_value="ACTIVE", reason="Admin Approved"
    )

    # Notify Seller
    notification_service.emit_notification(db, listing.seller_user_id, f"Success! Your listing '{listing.title}' has been approved and is now live.", "LISTING_APPROVED", f"/marketplace/{listing.id}")
    
    # Notify all verified buyers
    try:
        from app.models.buyer import Buyer
        verified_buyers = db.query(Buyer).filter(Buyer.id_verified == True).all()
        msg = f"🌾 New Crop Alert! '{listing.title}' is now available."
        if listing.status == "SCHEDULED":
            msg = f"🗓️ Upcoming Crop! '{listing.title}' is scheduled for auction soon. Wishlist it now!"
            
        for b in verified_buyers:
            try:
                notification_service.emit_notification(db, b.user_id, msg, "NEW_LISTING", f"/marketplace/{listing.id}")
            except Exception:
                pass
    except Exception as e:
        print(f"Error notifying buyers: {e}")
        
    db.commit()
    db.refresh(listing)
    return listing

@router.post("/listings/{listing_id}/reject", response_model=Listing)
def reject_listing(
    request: Request,
    listing_id: UUID,
    action: KycActionRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    """Reject a farmer/seller listing with a reason."""
    listing = db.query(ListingModel).filter(ListingModel.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    
    if listing.status not in ["PENDING", "ACTIVE"]:
         raise HTTPException(status_code=400, detail=f"Cannot reject listing in {listing.status} status")

    old_status = listing.status
    listing.status = "REJECTED"
    listing.rejection_reason = action.reason
    
    # Log Action
    log_admin_action(
        db, admin.id, "LISTING_REJECT", listing.seller_user_id, request.client.host if request.client else "unknown",
        old_value=old_status, new_value="REJECTED", reason=action.reason
    )

    # Notify Seller
    notification_service.emit_notification(db, listing.seller_user_id, f"ALERT: Your listing '{listing.title}' was rejected by admin. Reason: {action.reason}. Please update and submit again.", "LISTING_REJECTED", "/dashboard/my-listings")
    
    db.commit()
    db.refresh(listing)
    return listing

def log_admin_action(
    db: Session, 
    admin_id: int, 
    action_type: str, 
    target_user_id: Optional[int], 
    ip: str, 
    old_value: Optional[str] = None, 
    new_value: Optional[str] = None, 
    reason: Optional[str] = None,
    buyer_id: Optional[UUID] = None
):
    audit_log = AdminAuditLog(
        admin_id=admin_id,
        action_type=action_type,
        farmer_id=target_user_id, # Linking to user ID for audit consistency
        buyer_id=buyer_id,
        ip_address=ip,
        old_value=old_value,
        new_value=new_value,
        reason=reason
    )
    db.add(audit_log)

@router.get("/stats", response_model=AdminStats)
def get_admin_stats(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Get overview statistics for the admin dashboard."""
    # Farmer Stats (only User.role == "farmer")
    total_farmers = db.query(Farmer).join(User).filter(User.roles.contains(["farmer"])).count()
    profile_completed = db.query(Farmer).join(User).filter(User.roles.contains(["farmer"]), Farmer.profile_status == "Completed").count()
    pending_kyc = db.query(Farmer).join(User).filter(User.roles.contains(["farmer"]), Farmer.id_verified == False, Farmer.id_document_url != None).count()
    verified_farmers = db.query(Farmer).join(User).filter(User.roles.contains(["farmer"]), Farmer.id_verified == True).count()
    bank_verified_farmers = db.query(Farmer).join(User).filter(User.roles.contains(["farmer"]), Farmer.bank_verified == True).count()
    rejected_applications = db.query(Farmer).join(User).filter(User.roles.contains(["farmer"]), Farmer.profile_status == "Rejected").count()
    
    # Buyer Stats
    total_buyers = db.query(Buyer).count()
    pending_buyer_kyc = db.query(Buyer).filter(Buyer.profile_status == "Pending").count()
    verified_buyers = db.query(Buyer).filter(Buyer.id_verified == True).count()
    rejected_buyer_applications = db.query(Buyer).filter(Buyer.profile_status == "Rejected").count()

    # Seller Stats (New Seller Table)
    total_sellers = db.query(Seller).count()
    pending_seller_kyc = db.query(Seller).filter(Seller.id_verified == False, Seller.id_document_url != None).count()
    verified_sellers = db.query(Seller).filter(Seller.id_verified == True).count()
    bank_verified_sellers = db.query(Seller).filter(Seller.bank_verified == True).count()
    rejected_seller_applications = db.query(Seller).filter(Seller.profile_status == "Rejected").count()

    # Revenue Stats
    from app.models.wallet import PlatformWallet
    participation_sum = db.query(func.sum(ParticipationFee.amount)).filter(ParticipationFee.status == "PAID").scalar() or 0
    
    # Commission sum from commission_fees table
    commission_sum = db.query(func.sum(CommissionFee.amount)).scalar() or 0
    
    # Wallet balances (Taxes, platform fees, logistics margins)
    platform_wallet = db.query(PlatformWallet).first()
    wallet_balance = float(platform_wallet.balance) if platform_wallet else 0.0
    
    total_platform_fees = float(platform_wallet.total_platform_fees) if platform_wallet else 0.0
    
    total_revenue = float(participation_sum) + float(commission_sum) + total_platform_fees
    net_margins = float(commission_sum) + (float(platform_wallet.total_commissions) if platform_wallet else 0.0)
    total_taxes_collected = (float(platform_wallet.total_platform_gst) + float(platform_wallet.total_logistics_gst)) if platform_wallet else 0.0
    
    fraud_alerts = 0 
    premium_requests = db.query(Farmer).filter(Farmer.kyc_tier == "Premium").count()

    # Transporter Stats
    total_transporters = db.query(TransporterProfile).count()
    pending_transporter_kyc = db.query(TransporterProfile).filter(TransporterProfile.kyc_status == "PENDING").count()
    verified_transporters = db.query(TransporterProfile).filter(TransporterProfile.is_verified == True).count()
    rejected_transporter_applications = db.query(TransporterProfile).filter(TransporterProfile.kyc_status == "REJECTED").count()

    # Marketplace Stats
    total_orders = db.query(Order).count()
    active_listings = db.query(ListingModel).filter(ListingModel.status == "ACTIVE").count()

    # Attention Center Stats
    from app.models.dispute import Dispute
    open_disputes = db.query(Dispute).filter(~Dispute.status.in_(["RESOLVED_REFUNDED", "RESOLVED_REJECTED", "RESOLVED_PARTIAL", "CLOSED"])).count()
    
    from app.models.delivery import Delivery
    # Deliveries where estimated ETA has passed and it's still in transit
    delayed_deliveries = db.query(Delivery).filter(
        Delivery.status.in_(["OUT_FOR_DELIVERY", "IN_TRANSIT", "GOING_TO_PICKUP"]),
        Delivery.estimated_eta < func.now()
    ).count()

    # Revenue Timeseries & Snapshots
    from datetime import timedelta
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today - timedelta(days=today.weekday())
    month_start = today.replace(day=1)

    # Simplified snapshot: Just sum commission fee
    revenue_today = db.query(func.sum(CommissionFee.amount)).filter(CommissionFee.created_at >= today).scalar() or 0.0
    revenue_week = db.query(func.sum(CommissionFee.amount)).filter(CommissionFee.created_at >= week_start).scalar() or 0.0
    revenue_month = db.query(func.sum(CommissionFee.amount)).filter(CommissionFee.created_at >= month_start).scalar() or 0.0

    # Chart Data (Last 7 Days)
    revenue_chart = []
    for i in range(6, -1, -1):
        day_start = today - timedelta(days=i)
        day_end = day_start + timedelta(days=1)
        day_sum = db.query(func.sum(CommissionFee.amount)).filter(
            CommissionFee.created_at >= day_start,
            CommissionFee.created_at < day_end
        ).scalar() or 0.0
        # Dummy previous data for comparison UI
        prev_sum = db.query(func.sum(CommissionFee.amount)).filter(
            CommissionFee.created_at >= (day_start - timedelta(days=7)),
            CommissionFee.created_at < (day_end - timedelta(days=7))
        ).scalar() or 0.0
        revenue_chart.append({
            "name": day_start.strftime("%a"),
            "current": float(day_sum),
            "previous": float(prev_sum)
        })

    # Recent Activities
    recent_logs = db.query(AdminAuditLog).order_by(AdminAuditLog.timestamp.desc()).limit(5).all()
    recent_activities = []
    for log in recent_logs:
        recent_activities.append({
            "id": log.id,
            "title": log.action_type.replace("_", " ").title(),
            "time": log.timestamp.isoformat(),
            "status": "completed",
            "actor": "Admin"
        })

    # Regional Performance dynamically from users table
    
    total_states_users = db.query(func.count(User.id)).filter(
        User.state.isnot(None),
        User.state != ''
    ).scalar() or 1

    state_counts = db.query(
        User.state, func.count(User.id)
    ).filter(
        User.state.isnot(None),
        User.state != ''
    ).group_by(User.state).order_by(func.count(User.id).desc()).limit(5).all()

    regional_performance = []
    for state, count in state_counts:
        regional_performance.append({
            "state": state,
            "percentage": round((count / total_states_users) * 100)
        })

    return {
        "total_farmers": total_farmers,
        "profile_completed": profile_completed,
        "pending_kyc": pending_kyc,
        "verified_farmers": verified_farmers,
        "bank_verified_farmers": bank_verified_farmers,
        "rejected_applications": rejected_applications,
        "total_buyers": total_buyers,
        "pending_buyer_kyc": pending_buyer_kyc,
        "verified_buyers": verified_buyers,
        "rejected_buyer_applications": rejected_buyer_applications,
        "total_sellers": total_sellers,
        "pending_seller_kyc": pending_seller_kyc,
        "verified_sellers": verified_sellers,
        "bank_verified_sellers": bank_verified_sellers,
        "rejected_seller_applications": rejected_seller_applications,
        "total_transporters": total_transporters,
        "pending_transporter_kyc": pending_transporter_kyc,
        "verified_transporters": verified_transporters,
        "rejected_transporter_applications": rejected_transporter_applications,
        "fraud_alerts": fraud_alerts,
        "premium_requests": premium_requests,
        "total_revenue": total_revenue,
        "net_margins": net_margins,
        "total_platform_fees": total_platform_fees,
        "total_taxes_collected": total_taxes_collected,
        "total_orders": total_orders,
        "active_listings": active_listings,
        "open_disputes": open_disputes,
        "delayed_deliveries": delayed_deliveries,
        "revenue_today": float(revenue_today),
        "revenue_week": float(revenue_week),
        "revenue_month": float(revenue_month),
        "revenue_chart": revenue_chart,
        "recent_activities": recent_activities,
        "regional_performance": regional_performance
    }

@router.get("/farmers", response_model=PaginatedResponse[FarmerSummary])
def get_farmers_list(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
    status: Optional[str] = None,
    tier: Optional[str] = None,
    id_verified: Optional[bool] = None,
    needs_review: Optional[bool] = None,
    search: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=100)
) -> Any:
    """List farmers with optional filtering and pagination."""
    query = db.query(Farmer).join(User).options(contains_eager(Farmer.user))
    
    if start_date:
        query = query.filter(Farmer.created_at >= start_date)
    if end_date:
        query = query.filter(Farmer.created_at <= end_date)
        
    if search:
        search_term = f"%{search}%"
        query = query.filter(
            func.lower(User.first_name).like(func.lower(search_term)) |
            func.lower(User.last_name).like(func.lower(search_term)) |
            User.mobile_number.like(search_term)
        )
        
    if status is not None:
        query = query.filter(Farmer.profile_status == status)
    if tier is not None:
        query = query.filter(Farmer.kyc_tier == tier)
    if id_verified is not None:
        query = query.filter(User.id_verified == id_verified)
    if needs_review:
        query = query.filter(
            User.id_verified == False, 
            User.id_document_url != None,
            Farmer.profile_status != "Rejected"
        )
    
    total = query.count()
    farmers = query.order_by(Farmer.created_at.desc()).limit(size).offset((page - 1) * size).all()
    
    results = []
    for f in farmers:
        full_name = f.user.computed_full_name if f.user else "N/A"
        
        results.append({
            "id": f.farmer_id, # correct UUID
            "full_name": full_name or "N/A",
            "mobile_number": f.mobile_number or (f.user.mobile_number if f.user else "N/A") or "N/A",
            "profile_status": f.profile_status,
            "kyc_tier": f.kyc_tier,
            "bank_verified": f.bank_verified,
            "created_at": f.created_at,
            "updated_at": f.updated_at,
            "rejection_reason": f.rejection_reason
        })
        
    return {
        "items": results,
        "total": total,
        "page": page,
        "size": size,
        "pages": max(1, (total + size - 1) // size)
    }

@router.get("/farmers/{farmer_id}", response_model=FarmerResponse)
def get_farmer_detail(
    farmer_id: UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Get full details of a specific farmer."""
    farmer = db.query(Farmer).filter(Farmer.farmer_id == farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")
    return farmer

@router.post("/farmers/{farmer_id}/approve")
def approve_kyc(
    background_tasks: BackgroundTasks,
    request: Request,
    farmer_id: UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Approve farmer KYC."""
    farmer = db.query(Farmer).filter(Farmer.farmer_id == farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")
    
    old_tier = farmer.kyc_tier
    # id_verified is a @property on Farmer that proxies to User, so set on user
    farmer.user.id_verified = True
    farmer.photo_verified = True  # Admin approval covers biometric verification
    farmer.kyc_tier = "Verified"
    farmer.profile_status = "Completed"
    
    log_admin_action(
        db, admin.id, "KYC_APPROVE", farmer.user_id, request.client.host if request.client else "unknown",
        old_value=old_tier, new_value="Verified"
    )
    db.commit()
    return {"message": f"KYC Approved for Farmer {farmer_id}"}

@router.post("/farmers/{farmer_id}/verify-bank")
def verify_farmer_bank(
    request: Request,
    farmer_id: UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Verify farmer bank account manually (for legacy verified users)."""
    farmer = db.query(Farmer).filter(Farmer.farmer_id == farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")
    
    farmer.user.bank_verified = True
    
    log_admin_action(
        db, admin.id, "BANK_VERIFY", farmer.user_id, request.client.host if request.client else "unknown",
        new_value="Verified"
    )
    db.commit()
    return {"message": f"Bank Verified for Farmer {farmer_id}"}

@router.post("/farmers/{farmer_id}/reject")
def reject_kyc(
    request: Request,
    farmer_id: UUID,
    action: KycActionRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Reject farmer KYC with a reason."""
    farmer = db.query(Farmer).filter(Farmer.farmer_id == farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")
    
    farmer.user.id_verified = False
    farmer.profile_status = "Rejected"
    farmer.rejection_reason = action.reason
    
    log_admin_action(
        db, admin.id, "KYC_REJECT", farmer.user_id, request.client.host if request.client else "unknown",
        new_value="Rejected", reason=action.reason
    )
    db.commit()
    return {"message": f"KYC Rejected for Farmer {farmer_id}"}

@router.post("/farmers/{farmer_id}/suspend")
def suspend_farmer(
    request: Request,
    farmer_id: UUID,
    action: KycActionRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Suspend farmer account."""
    farmer = db.query(Farmer).filter(Farmer.farmer_id == farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")
    
    user = farmer.user
    if not user:
         raise HTTPException(status_code=404, detail="User account not found")
    
    log_admin_action(
        db, admin.id, "USER_SUSPEND", user.id, request.client.host if request.client else "unknown",
        old_value="Active", new_value="Suspended", reason=action.reason
    )
    user.is_active = False
    user.suspension_reason = action.reason
    db.commit()
    return {"message": f"Account suspended for Farmer {farmer_id}"}

@router.post("/users/{user_id}/suspend")
def suspend_user(
    request: Request,
    user_id: int,
    action: KycActionRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Universal suspend user account."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User account not found")
    
    log_admin_action(
        db, admin.id, "USER_SUSPEND", user.id, request.client.host if request.client else "unknown",
        old_value="Active", new_value="Suspended", reason=action.reason
    )
    user.is_active = False
    user.suspension_reason = action.reason
    db.commit()
    return {"message": f"Account suspended for User {user_id}"}


@router.post("/users/{user_id}/activate")
def activate_user(
    request: Request,
    user_id: int,
    action: KycActionRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Universal activate/unblock user account."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User account not found")
    
    log_admin_action(
        db, admin.id, "USER_ACTIVATE", user.id, request.client.host if request.client else "unknown",
        old_value="Suspended", new_value="Active", reason=action.reason
    )
    user.is_active = True
    user.suspension_reason = None
    db.commit()
    return {"message": f"Account activated for User {user_id}"}

@router.get("/users/{user_id}/full-history")
def get_user_full_history(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Get full aggregated history of a user."""
    from app.models.wallet import FarmerWallet, SellerWallet, BuyerWallet, TransporterWallet
    from app.models.bid import Bid
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User account not found")
        
    # 1. Listings
    listings = db.query(ListingModel).filter(ListingModel.seller_user_id == user_id).order_by(ListingModel.created_at.desc()).all()
    
    # 2. Purchases (Orders)
    orders = db.query(Order).filter(Order.buyer_id == user_id).order_by(Order.created_at.desc()).all()
    
    # 3. Bids
    bids = db.query(Bid).filter(Bid.bidder_id == user_id).order_by(Bid.timestamp.desc()).all()
    
    # 4. Wallet Transactions
    transactions = []
    if user.farmer_profile:
        fw = db.query(FarmerWallet).filter(FarmerWallet.farmer_id == user.farmer_profile.farmer_id).first()
        if fw: transactions.extend(fw.transactions)
    if user.seller_profile:
        sw = db.query(SellerWallet).filter(SellerWallet.seller_id == user.seller_profile.seller_id).first()
        if sw: transactions.extend(sw.transactions)
    if user.buyer_profile:
        bw = db.query(BuyerWallet).filter(BuyerWallet.buyer_id == user.buyer_profile.buyer_id).first()
        if bw: transactions.extend(bw.transactions)
    if user.transporter_profile:
        tw = db.query(TransporterWallet).filter(TransporterWallet.transporter_id == user.transporter_profile.id).first()
        if tw: transactions.extend(tw.transactions)
        
    transactions.sort(key=lambda x: x.created_at, reverse=True)
        
    # 5. Reviews
    reviews_given = db.query(Review).filter(Review.reviewer_id == user_id).order_by(Review.created_at.desc()).all()
    reviews_received = db.query(Review).filter(Review.reviewee_id == user_id).order_by(Review.created_at.desc()).all()
    for l in listings:
        print(f"Listing ID {l.id} Quantity: {l.quantity} Unit: {l.unit}")

    return {
        "user_id": user_id,
        "listings": [{
            "id": l.id,
            "title": l.title,
            "status": l.status,
            "price": float(l.base_price),
            "quantity": float(l.quantity) if l.quantity and float(l.quantity) > 0 else (float(l.weight_in_kg) if getattr(l, 'weight_in_kg', None) else 0.0),
            "unit": l.unit,
            "created_at": l.created_at.isoformat() if l.created_at else None
        } for l in listings],
        "purchases": [{
            "id": o.id,
            "status": o.status,
            "total_price": float(o.total_price),
            "created_at": o.created_at.isoformat() if o.created_at else None
        } for o in orders],
        "bids": [{
            "id": b.id,
            "listing_id": b.listing_id,
            "bid_amount": float(b.amount),
            "status": "ACCEPTED" if b.auto_accept else "PENDING",
            "created_at": b.timestamp.isoformat() if b.timestamp else None
        } for b in bids],
        "wallet_transactions": [{
            "id": t.id,
            "amount": float(t.amount),
            "type": t.type,
            "status": t.status,
            "created_at": t.created_at.isoformat() if t.created_at else None
        } for t in transactions],
        "reviews": {
            "given": [{
                "id": r.id,
                "rating": r.rating,
                "reviewee_id": r.reviewee_id,
                "comment": r.review_text,
                "created_at": r.created_at.isoformat() if r.created_at else None
            } for r in reviews_given],
            "received": [{
                "id": r.id,
                "rating": r.rating,
                "reviewer_id": r.reviewer_id,
                "comment": r.review_text,
                "created_at": r.created_at.isoformat() if r.created_at else None
            } for r in reviews_received]
        }
    }

@router.get("/audit-logs", response_model=List[AdminAuditLogResponse])
def get_audit_logs(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """View all administrative audit logs."""
    logs = db.query(AdminAuditLog).order_by(AdminAuditLog.timestamp.desc()).all()
    return logs

# Buyer Management Endpoints
@router.get("/buyers", response_model=PaginatedResponse[BuyerSummary])
def get_buyers_list(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
    status: Optional[str] = None,
    id_verified: Optional[bool] = None,
    needs_review: Optional[bool] = None,
    search: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=100)
) -> Any:
    """List buyers with optional filtering and pagination."""
    query = db.query(Buyer).join(User).options(contains_eager(Buyer.user))
    
    if start_date:
        query = query.filter(Buyer.created_at >= start_date)
    if end_date:
        query = query.filter(Buyer.created_at <= end_date)
        
    if search:
        search_term = f"%{search}%"
        query = query.filter(
            func.lower(User.first_name).like(func.lower(search_term)) |
            func.lower(User.last_name).like(func.lower(search_term)) |
            User.mobile_number.like(search_term)
        )
        
    if status is not None:
        query = query.filter(Buyer.profile_status == status)
    if id_verified is not None:
        query = query.filter(User.id_verified == id_verified)
    if needs_review:
        query = query.filter(Buyer.profile_status == "Pending")
    
    total = query.count()
    buyers = query.order_by(Buyer.created_at.desc()).limit(size).offset((page - 1) * size).all()
    
    # Bulk calculate total platform margin for all buyers
    margin_map = {}
    if buyers:
        buyer_ids = [b.user_id for b in buyers]
        # Calculate margin in DB using bulk fetch
        margins = db.query(
            Order.buyer_id,
            Order.total_price,
            ListingModel.platform_margin_percent
        ).join(
            ListingModel, Order.listing_id == ListingModel.id
        ).filter(
            Order.status == "PAID",
            Order.buyer_id.in_(buyer_ids)
        ).all()
        
        for m in margins:
            if m.platform_margin_percent:
                b_id = m.buyer_id
                amt = float(m.total_price) * (float(m.platform_margin_percent) / 100.0)
                margin_map[b_id] = margin_map.get(b_id, 0.0) + amt

    results = []
    for b in buyers:
        full_name = b.user.computed_full_name if b.user else "N/A"
        total_margin = margin_map.get(b.user_id, 0.0)

        results.append({
            "id": b.buyer_id,
            "full_name": full_name or "N/A",
            "mobile_number": b.mobile_number or (b.user.mobile_number if b.user else "N/A") or "N/A",
            "profile_status": b.profile_status,
            "id_verified": b.id_verified,
            "created_at": b.created_at,
            "updated_at": b.updated_at,
            "rejection_reason": b.rejection_reason,
            "total_platform_margin": Decimal(str(total_margin))
        })
        
    return {
        "items": results,
        "total": total,
        "page": page,
        "size": size,
        "pages": max(1, (total + size - 1) // size)
    }

@router.get("/buyers/{buyer_id}", response_model=BuyerResponse)
def get_buyer_detail(
    buyer_id: UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Get full details of a specific buyer with financial insights."""
    buyer = db.query(Buyer).filter(Buyer.buyer_id == buyer_id).first()
    if not buyer:
        raise HTTPException(status_code=404, detail="Buyer not found")
    
    # Financial Aggregations
    # 1. Total Purchases (Paid orders) & Platform Margin
    orders_with_listings = db.query(Order.total_price, ListingModel.platform_margin_percent).join(
        ListingModel, Order.listing_id == ListingModel.id
    ).filter(
        Order.buyer_id == buyer.user_id,
        Order.status == "PAID"
    ).all()
    
    total_purchases = sum(float(o.total_price) for o in orders_with_listings)
    
    # 2. Platform Margin aggregation
    total_margin_amt = 0.0
    margins = []
    for order_total, margin_pct in orders_with_listings:
        if margin_pct:
            pct = float(margin_pct)
            amt = float(order_total) * (pct / 100.0)
            total_margin_amt += amt
            margins.append(pct)
            
    avg_margin = sum(margins) / len(margins) if margins else 0.0
    
    # 3. Get Global Limit for context
    limit_setting = db.query(AppSetting).filter(AppSetting.key == "platform_margin_limit_percent").first()
    global_limit = float(limit_setting.value) if limit_setting else 10.0
    
    # Attach to the object (Pydantic will pick them up)
    buyer.total_purchases = Decimal(str(total_purchases))
    buyer.total_platform_margin = Decimal(str(total_margin_amt))
    buyer.average_margin_percent = Decimal(str(avg_margin))
    buyer.platform_margin_limit = Decimal(str(global_limit))
    
    return buyer

@router.post("/buyers/{buyer_id}/approve")
def approve_buyer_kyc(
    background_tasks: BackgroundTasks,
    request: Request,
    buyer_id: UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Approve buyer KYC."""
    buyer = db.query(Buyer).filter(Buyer.buyer_id == buyer_id).first()
    if not buyer:
        raise HTTPException(status_code=404, detail="Buyer not found")
    
    buyer.user.id_verified = True
    buyer.photo_verified = True # Admin approval covers biometric verification
    buyer.profile_status = "Completed"
    
    log_admin_action(
        db, admin.id, "BUYER_KYC_APPROVE", buyer.user_id, request.client.host if request.client else "unknown",
        new_value="Verified", buyer_id=buyer_id
    )
    db.commit()
    return {"message": f"KYC Approved for Buyer {buyer_id}"}

@router.post("/buyers/{buyer_id}/reject")
def reject_buyer_kyc(
    request: Request,
    buyer_id: UUID,
    action: KycActionRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Reject buyer KYC with a reason."""
    buyer = db.query(Buyer).filter(Buyer.buyer_id == buyer_id).first()
    if not buyer:
        raise HTTPException(status_code=404, detail="Buyer not found")
    
    buyer.user.id_verified = False
    buyer.profile_status = "Rejected"
    buyer.rejection_reason = action.reason
    
    log_admin_action(
        db, admin.id, "BUYER_KYC_REJECT", buyer.user_id, request.client.host if request.client else "unknown",
        new_value="Rejected", reason=action.reason, buyer_id=buyer_id
    )
    db.commit()
    return {"message": f"KYC Rejected for Buyer {buyer_id}"}

# Seller Management Endpoints
@router.get("/sellers", response_model=PaginatedResponse[SellerSummary])
def get_sellers_list(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
    status: Optional[str] = None,
    id_verified: Optional[bool] = None,
    needs_review: Optional[bool] = None,
    search: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=100)
) -> Any:
    """List sellers with optional filtering and pagination."""
    query = db.query(Seller).join(User).options(contains_eager(Seller.user))
    
    if start_date:
        query = query.filter(Seller.created_at >= start_date)
    if end_date:
        query = query.filter(Seller.created_at <= end_date)
        
    if search:
        search_term = f"%{search}%"
        query = query.filter(
            func.lower(User.first_name).like(func.lower(search_term)) |
            func.lower(User.last_name).like(func.lower(search_term)) |
            User.mobile_number.like(search_term)
        )
        
    if status is not None:
        query = query.filter(Seller.profile_status == status)
    if id_verified is not None:
        query = query.filter(User.id_verified == id_verified)
    if needs_review:
        query = query.filter(
            User.id_verified == False,
            User.id_document_url != None,
            Seller.profile_status != "Rejected"
        )
    
    total = query.count()
    sellers = query.order_by(Seller.created_at.desc()).limit(size).offset((page - 1) * size).all()
    
    results = []
    for s in sellers:
        full_name = s.user.computed_full_name if s.user else "N/A"
        results.append({
            "id": s.seller_id,
            "full_name": full_name or "N/A",
            "mobile_number": s.mobile_number or (s.user.mobile_number if s.user else "N/A") or "N/A",
            "profile_status": s.profile_status,
            "id_verified": s.id_verified,
            "bank_verified": s.bank_verified,
            "created_at": s.created_at,
            "updated_at": s.updated_at,
            "rejection_reason": s.rejection_reason
        })
        
    return {
        "items": results,
        "total": total,
        "page": page,
        "size": size,
        "pages": max(1, (total + size - 1) // size)
    }

@router.get("/sellers/{seller_id}", response_model=SellerResponse) 
def get_seller_detail(
    seller_id: UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Get full details of a specific seller."""
    seller = db.query(Seller).filter(Seller.seller_id == seller_id).first()
    if not seller:
        raise HTTPException(status_code=404, detail="Seller not found")
    return seller

@router.post("/sellers/{seller_id}/approve")
def approve_seller_kyc(
    background_tasks: BackgroundTasks,
    request: Request,
    seller_id: UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Approve seller KYC."""
    seller = db.query(Seller).filter(Seller.seller_id == seller_id).first()
    if not seller:
        raise HTTPException(status_code=404, detail="Seller not found")
    
    seller.user.id_verified = True
    seller.photo_verified = True # Admin approval covers biometric verification
    seller.profile_status = "Completed"
    
    # Log admin action (using target_user_id for audit consistency)
    log_admin_action(
        db, admin.id, "SELLER_KYC_APPROVE", seller.user_id, request.client.host if request.client else "unknown",
        new_value="Verified"
    )
    db.commit()
    return {"message": f"KYC Approved for Seller {seller_id}"}

@router.post("/sellers/{seller_id}/verify-bank")
def verify_seller_bank(
    request: Request,
    seller_id: UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Verify seller bank account manually (for legacy verified users)."""
    seller = db.query(Seller).filter(Seller.seller_id == seller_id).first()
    if not seller:
        raise HTTPException(status_code=404, detail="Seller not found")
    
    seller.user.bank_verified = True
    
    log_admin_action(
        db, admin.id, "BANK_VERIFY", seller.user_id, request.client.host if request.client else "unknown",
        new_value="Verified"
    )
    db.commit()
    return {"message": f"Bank Verified for Seller {seller_id}"}

@router.post("/sellers/{seller_id}/reject")
def reject_seller_kyc(
    request: Request,
    seller_id: UUID,
    action: KycActionRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Reject seller KYC with a reason."""
    seller = db.query(Seller).filter(Seller.seller_id == seller_id).first()
    if not seller:
        raise HTTPException(status_code=404, detail="Seller not found")
    
    seller.user.id_verified = False
    seller.profile_status = "Rejected"
    seller.rejection_reason = action.reason
    
    log_admin_action(
        db, admin.id, "SELLER_KYC_REJECT", seller.user_id, request.client.host if request.client else "unknown",
        new_value="Rejected", reason=action.reason
    )
    db.commit()
    return {"message": f"KYC Rejected for Seller {seller_id}"}
@router.get("/transporters", response_model=PaginatedResponse[TransporterSummary])
def get_transporters_list(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
    status: Optional[str] = None,
    is_verified: Optional[bool] = None,
    search: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=100)
) -> Any:
    """List transporters with optional filtering and pagination."""
    query = db.query(TransporterProfile).join(User).options(contains_eager(TransporterProfile.user))
    
    if start_date:
        query = query.filter(TransporterProfile.created_at >= start_date)
    if end_date:
        query = query.filter(TransporterProfile.created_at <= end_date)
        
    if search:
        search_term = f"%{search}%"
        query = query.filter(
            func.lower(User.first_name).like(func.lower(search_term)) |
            func.lower(User.last_name).like(func.lower(search_term)) |
            User.mobile_number.like(search_term)
        )
        
    if status is not None:
        query = query.filter(TransporterProfile.kyc_status == status)
    if is_verified is not None:
        if is_verified:
            query = query.filter(TransporterProfile.kyc_status == "APPROVED")
        else:
            query = query.filter(TransporterProfile.kyc_status != "APPROVED")
    
    total = query.count()
    transporters = query.order_by(TransporterProfile.created_at.desc()).limit(size).offset((page - 1) * size).all()
    
    results = []
    for t in transporters:
        full_name = t.user.computed_full_name if t.user else "N/A"
        results.append({
            "id": t.id,
            "full_name": full_name or "N/A",
            "mobile_number": t.user.mobile_number if t.user else "N/A",
            "profile_status": t.kyc_status,
            "id_verified": t.is_verified,
            "created_at": getattr(t, 'created_at', datetime.now()), 
            "updated_at": getattr(t, 'updated_at', None),
            "rejection_reason": t.rejection_reason
        })
        
    return {
        "items": results,
        "total": total,
        "page": page,
        "size": size,
        "pages": max(1, (total + size - 1) // size)
    }

@router.get("/transporters/{transporter_id}", response_model=TransporterResponse)
def get_transporter_detail(
    transporter_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Get full details of a specific transporter."""
    transporter = db.query(TransporterProfile).filter(TransporterProfile.id == transporter_id).first()
    if not transporter:
        raise HTTPException(status_code=404, detail="Transporter not found")
    
    # Fields like mobile_number and full_name are populated via properties on the model
    return transporter

@router.post("/transporters/{transporter_id}/approve")
def approve_transporter_kyc(
    background_tasks: BackgroundTasks,
    request: Request,
    transporter_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Approve transporter KYC."""
    transporter = db.query(TransporterProfile).filter(TransporterProfile.id == transporter_id).first()
    if not transporter:
        raise HTTPException(status_code=404, detail="Transporter not found")
    
    transporter.is_verified = True
    transporter.kyc_status = "APPROVED"
    transporter.rejection_reason = None  # Clear any previous rejection reason
    
    log_admin_action(
        db, admin.id, "TRANSPORTER_KYC_APPROVE", transporter.user_id, request.client.host if request.client else "unknown",
        new_value="Verified"
    )
    db.commit()
    
    # Notify transporter
    try:
        notification_service.emit_notification(
            db,
            transporter.user_id,
            "🎉 Congratulations! Your KYC has been approved. You can now access jobs and start accepting deliveries.",
            "KYC_APPROVED",
            "/transporter-dashboard?tab=available"
        )
    except Exception as e:
        print(f"Transporter KYC approval notification failed: {e}")
    
    return {"message": f"KYC Approved for Transporter {transporter_id}"}

@router.post("/transporters/{transporter_id}/reject")
def reject_transporter_kyc(
    request: Request,
    transporter_id: int,
    action: KycActionRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Reject transporter KYC with a reason."""
    transporter = db.query(TransporterProfile).filter(TransporterProfile.id == transporter_id).first()
    if not transporter:
        raise HTTPException(status_code=404, detail="Transporter not found")
    
    transporter.is_verified = False
    transporter.kyc_status = "REJECTED"
    transporter.rejection_reason = action.reason
    
    log_admin_action(
        db, admin.id, "TRANSPORTER_KYC_REJECT", transporter.user_id, request.client.host if request.client else "unknown",
        new_value="Rejected", reason=action.reason
    )
    db.commit()
    
    # Notify transporter
    try:
        notification_service.emit_notification(
            db,
            transporter.user_id,
            f"⚠️ Your KYC verification was rejected. Reason: {action.reason}. Please update your documents and resubmit.",
            "KYC_REJECTED",
            "/transporter-dashboard?tab=profile"
        )
    except Exception as e:
        print(f"Transporter KYC rejection notification failed: {e}")
    
    return {"message": f"KYC Rejected for Transporter {transporter_id}"}

@router.get("/revenue", response_model=RevenueResponse)
def get_revenue_report(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
) -> Any:
    """Aggregate platform revenue from participation fees and commissions."""
    print(f"DEBUG: Entering get_revenue_report - Admin ID: {admin.id}")
    
    # 1. Participation Fees
    participation_records = db.query(ParticipationFee).filter(ParticipationFee.status == "PAID").all()
    participation_revenue = []
    total_participation = 0.0
    
    for pf in participation_records:
        # Resolve names
        farmer_name = "N/A"
        if pf.listing and pf.listing.seller:
            farmer_name = pf.listing.seller.computed_full_name
            
        buyer_username = pf.buyer.username if pf.buyer else "N/A"
        buyer_full_name = pf.buyer.full_name if pf.buyer else "N/A"
        
        participation_revenue.append(ParticipationFeeRevenue(
            farmer_name=farmer_name or "N/A",
            buyer_username=buyer_username or "N/A",
            buyer_full_name=buyer_full_name or "N/A",
            created_at=pf.created_at,
            listing_title=(pf.listing.title if pf.listing else "N/A") or "N/A",
            product_name=(pf.listing.product.name if (pf.listing and pf.listing.product) else (pf.listing.custom_product_name if pf.listing else "N/A")) or "N/A",
            amount=float(pf.amount),
            transaction_id=pf.transaction_id or "N/A",
            status=pf.status
        ))
        total_participation += float(pf.amount)
        
    # 2. Commission Fees (from dedicated table)
    commissions = db.query(CommissionFee).order_by(CommissionFee.created_at.desc()).all()
    commission_revenue = []
    total_commission = 0.0
    
    for comm in commissions:
        order = comm.order
        listing = comm.listing
        farmer = comm.seller
        
        farmer_name = "N/A"
        if farmer:
            farmer_name = farmer.computed_full_name
            
        buyer_name = "N/A"
        if order and order.buyer:
            buyer_name = order.buyer.full_name or order.buyer.username
            
        product_name = "N/A"
        if listing and listing.product:
            product_name = listing.product.name
        elif listing:
            product_name = listing.custom_product_name
            
        price_type = listing.price_type if listing else "N/A"
        transaction_id = order.razorpay_order_id if order else "N/A"

        commission_revenue.append(CommissionFeeRevenue(
            farmer_name=farmer_name or "N/A",
            type=price_type,
            product_name=product_name or "N/A",
            amount=float(comm.amount),
            buyer_name=buyer_name or "N/A",
            created_at=comm.created_at,
            transaction_id=transaction_id or "N/A"
        ))
        total_commission += float(comm.amount)
        
    # 3. Tax Records (from Orders)
    from sqlalchemy import or_
    orders_with_taxes = db.query(Order).filter(or_(Order.platform_fee > 0, Order.platform_gst > 0, Order.logistics_gst > 0)).order_by(Order.created_at.desc()).all()
    
    tax_records = []
    total_platform_fees = 0.0
    total_platform_gst = 0.0
    total_logistics_gst = 0.0
    
    for o in orders_with_taxes:
        buyer_name = o.buyer.full_name or o.buyer.username if o.buyer else "N/A"
        product_name = o.listing.product.name if (o.listing and o.listing.product) else (o.listing.custom_product_name if o.listing else "N/A")
        
        pf = float(o.platform_fee or 0)
        pg = float(o.platform_gst or 0)
        lg = float(o.logistics_gst or 0)
        
        tax_records.append(TaxRevenue(
            buyer_name=buyer_name,
            product_name=product_name,
            platform_fee=pf,
            platform_gst=pg,
            logistics_gst=lg,
            total_tax_amount=pf + pg + lg,
            created_at=o.created_at,
            transaction_id=o.razorpay_order_id or "N/A"
        ))
        
        total_platform_fees += pf
        total_platform_gst += pg
        total_logistics_gst += lg

    total_taxes_collected = total_platform_gst + total_logistics_gst

    return RevenueResponse(
        participation_fees=participation_revenue,
        commission_fees=commission_revenue,
        tax_records=tax_records,
        total_participation=total_participation,
        total_commission=total_commission,
        total_platform_fees=total_platform_fees,
        total_taxes_collected=total_taxes_collected,
        total_revenue=total_participation + total_commission + total_platform_fees + total_taxes_collected,
        net_margins=total_participation + total_commission + total_platform_fees
    )


# ─── CERTIFICATION ADMIN ENDPOINTS ───────────────────────────────────────────

@router.get("/certifications")
def admin_list_certifications(
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Admin: List all farmer certifications, optionally filtered by status."""
    from app.models.certification import Certification

    query = db.query(Certification).options(joinedload(Certification.farmer), joinedload(Certification.seller))
    if status:
        query = query.filter(Certification.status == status)

    certs = query.order_by(Certification.created_at.desc()).all()

    result = []
    for c in certs:
        # Resolve owner info
        owner_first_name = None
        owner_last_name = None
        owner_mobile = None
        
        if c.farmer_id and c.farmer:
            owner_first_name = c.farmer.first_name
            owner_last_name = c.farmer.last_name
            owner_mobile = c.farmer.mobile_number
        elif c.seller_id and c.seller:
            owner_first_name = c.seller.first_name
            owner_last_name = c.seller.last_name
            owner_mobile = c.seller.mobile_number

        item = {
            "cert_id": str(c.cert_id),
            "farmer_id": str(c.farmer_id) if c.farmer_id else None,
            "seller_id": str(c.seller_id) if c.seller_id else None,
            "farmer_first_name": owner_first_name,
            "farmer_last_name": owner_last_name,
            "farmer_mobile": owner_mobile,
            "cert_type": c.cert_type,
            "cert_name": c.cert_name,
            "cert_number": c.cert_number,
            "issuer": c.issuer,
            "applies_to_all_crops": c.applies_to_all_crops,
            "crop_names": c.crop_names,
            "issue_date": str(c.issue_date) if c.issue_date else None,
            "is_non_expirable": c.is_non_expirable,
            "expiry_date": str(c.expiry_date) if c.expiry_date else None,
            "file_url": c.file_url,
            "status": c.status,
            "admin_notes": c.admin_notes,
            "reviewed_at": c.reviewed_at.isoformat() if c.reviewed_at else None,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        }
        result.append(item)

    return result


@router.post("/certifications/{cert_id}/approve")
def admin_approve_certification(
    cert_id: UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Admin: Approve a farmer certification — sets status to VALID."""
    from app.models.certification import Certification, CertificationStatus

    cert = db.query(Certification).filter(Certification.cert_id == cert_id).first()
    if not cert:
        raise HTTPException(status_code=404, detail="Certification not found")

    cert.status = CertificationStatus.VALID
    cert.admin_notes = None
    cert.reviewed_by = admin.id
    cert.reviewed_at = datetime.now(timezone.utc)

    # Notify Owner (Farmer or Seller)
    target_user_id = None
    target_link = "/farmer-dashboard?tab=certifications"

    if cert.farmer_id:
        farmer = db.query(Farmer).filter(Farmer.farmer_id == cert.farmer_id).first()
        if farmer:
            target_user_id = farmer.user_id
            target_link = "/farmer-dashboard?tab=certifications"
    elif cert.seller_id:
        seller = db.query(Seller).filter(Seller.seller_id == cert.seller_id).first()
        if seller:
            target_user_id = seller.user_id
            target_link = "/seller-dashboard?tab=certifications"

    if target_user_id:
        notification_service.emit_notification(
            db, target_user_id,
            f"✅ Your {cert.cert_type} certificate has been verified and approved!",
            "CERT_APPROVED",
            target_link
        )

    db.commit()
    return {"message": f"Certification {cert_id} approved successfully"}


@router.post("/certifications/{cert_id}/reject")
def admin_reject_certification(
    cert_id: UUID,
    action: KycActionRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Admin: Reject a farmer certification with a reason."""
    from app.models.certification import Certification, CertificationStatus

    cert = db.query(Certification).filter(Certification.cert_id == cert_id).first()
    if not cert:
        raise HTTPException(status_code=404, detail="Certification not found")

    cert.status = CertificationStatus.REJECTED
    cert.admin_notes = action.reason
    cert.reviewed_by = admin.id
    cert.reviewed_at = datetime.now(timezone.utc)

    # Notify Owner (Farmer or Seller)
    target_user_id = None
    target_link = "/farmer-dashboard?tab=certifications"

    if cert.farmer_id:
        farmer = db.query(Farmer).filter(Farmer.farmer_id == cert.farmer_id).first()
        if farmer:
            target_user_id = farmer.user_id
            target_link = "/farmer-dashboard?tab=certifications"
    elif cert.seller_id:
        seller = db.query(Seller).filter(Seller.seller_id == cert.seller_id).first()
        if seller:
            target_user_id = seller.user_id
            target_link = "/seller-dashboard?tab=certifications"

    if target_user_id:
        notification_service.emit_notification(
            db, target_user_id,
            f"❌ Your {cert.cert_type} certificate was rejected. Reason: {action.reason}. Please re-upload a valid document.",
            "CERT_REJECTED",
            target_link
        )

    db.commit()
    return {"message": f"Certification {cert_id} rejected"}

@router.get("/reviews")
def get_all_reviews(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    """Admin: View all reviews for moderation."""
    reviews = db.query(Review).order_by(Review.created_at.desc()).all()
    # Manual conversion to dict to include calculated fields if needed, 
    # but ReviewOut already handles basic fields.
    return reviews

@router.patch("/reviews/{review_id}/flag")
def toggle_review_flag(
    review_id: UUID,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin)
):
    """Admin: Toggle the flagged status of a review."""
    review = db.query(Review).filter(Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    
    # Toggle (0 to 1, 1 to 0)
    review.is_flagged = 1 if review.is_flagged == 0 else 0
    db.commit()
    db.refresh(review)
    return {"message": "Review status updated", "is_flagged": review.is_flagged}
