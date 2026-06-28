from sqlalchemy.orm import Session
from typing import List, Optional, Any
from uuid import UUID
from datetime import datetime, timezone, timedelta
from decimal import Decimal
import json

from app.models.listing import Listing as ListingModel
from app.models.product import Product as ProductModel
from app.models.user import User as UserModel
from app.models.setting import AppSetting
from app.models.pricing import MarketPrice, CategoryRule
from app.models.certification import Certification, CertificationStatus, CertificationType, CERT_GATED_FARMING_TYPES
from app.models.auction_winner import AuctionWinner
from app.models.participation_fee import ParticipationFee
from app.models.order import Order as OrderModel
from app.repositories.listing_repo import listing_repo
from app.services.notification_service import notification_service
from app.services.pricing_service import PricingService
from sqlalchemy import cast, Numeric, func

class ListingService:
    def get_listings(
        self, 
        db: Session, 
        category_id: Optional[UUID] = None,
        transaction_mode: Optional[str] = None,
        price_type: Optional[str] = None,
        status: Optional[str] = None,
        current_user: Any = None
    ):
        # 1. Handle Expiry (Moved logic from router)
        now = datetime.now(timezone.utc)
        expired_ids = db.query(ListingModel.id).filter(
            ListingModel.price_type == "AUCTION",
            ListingModel.status == "ACTIVE",
            ListingModel.auction_end_time <= now
        ).all()
        
        for (lid,) in expired_ids:
            l_temp = listing_repo.get_listing(db, lid)
            if l_temp:
                self.check_auction_expiry(l_temp, db)
        
        try:
            db.commit()
        except:
            db.rollback()
        db.expunge_all()

        if current_user:
            current_user = db.merge(current_user)

        query = listing_repo.get_listings_query(db)

        if status == "ALL":
            query = query.filter(ListingModel.status != "DELETED")
        elif status:
            query = query.filter(ListingModel.status == status)
        else:
            query = query.filter(ListingModel.status == "ACTIVE")

        if category_id:
            query = query.filter(ListingModel.category_id == category_id)
        if transaction_mode:
            query = query.filter(ListingModel.transaction_mode == transaction_mode)
        if price_type:
            query = query.filter(ListingModel.price_type == price_type)

        query = query.order_by(
            ListingModel.is_promoted.desc(),
            ListingModel.created_at.desc()
        )
        listings = query.all()

        for l in listings:
            self.populate_winner_info(l, db, current_user)
            l.participation_fee_paid = False
            l.is_wishlisted = listing_repo.is_wishlisted(db, current_user.id, l.id) if current_user else False
            l.bids_count = listing_repo.count_bids(db, l.id) if l.price_type == "AUCTION" else 0
            l.is_verified = self.check_listing_verification(l, db)

        return listings

    def check_auction_expiry(self, db_listing: ListingModel, db: Session):
        from app.api.v1.market_utils import check_auction_expiry as unified_check
        return unified_check(db_listing, db)

    def get_top_bids(self, listing_id: UUID, db: Session):
        from app.models.bid import Bid as BidModel
        return db.query(BidModel.bidder_id, BidModel.amount, BidModel.auto_accept)\
            .filter(BidModel.listing_id == listing_id)\
            .order_by(cast(BidModel.amount, Numeric).desc(), BidModel.timestamp.asc()).all()

    def populate_winner_info(self, l: ListingModel, db: Session, current_user: Any = None, order_id: Optional[str] = None):
        from app.api.v1.market_utils import populate_winner_info as unified_populate
        return unified_populate(l, db, current_user, order_id)

    def check_listing_verification(self, l: ListingModel, db: Session) -> bool:
        if not l.farming_type or l.farming_type not in CERT_GATED_FARMING_TYPES: return False
        required_cert = CERT_GATED_FARMING_TYPES[l.farming_type]
        seller = l.seller
        if not seller: return False
        f_id = seller.farmer_profile.farmer_id if seller.farmer_profile else None
        s_id = seller.seller_profile.seller_id if seller.seller_profile else None
        if not f_id and not s_id: return False
        crop_name = (l.product.name if l.product else (l.custom_product_name or l.title)).lower().strip()
        cert_filters = [Certification.cert_type == required_cert, Certification.status == CertificationStatus.VALID]
        if f_id and s_id: cert_filters.append((Certification.farmer_id == f_id) | (Certification.seller_id == s_id))
        elif f_id: cert_filters.append(Certification.farmer_id == f_id)
        else: cert_filters.append(Certification.seller_id == s_id)
        valid_certs = db.query(Certification).filter(*cert_filters).all()
        cur_date = datetime.now().date()
        for cert in valid_certs:
            if not cert.is_non_expirable and cert.expiry_date and cert.expiry_date < cur_date: continue
            if cert.applies_to_all_crops: return True
            if cert.crop_names and crop_name in cert.crop_names.lower(): return True
        return False

listing_service = ListingService()
