from app.db.session import Base
from sqlalchemy.orm import configure_mappers
from app.models.notification import Notification
from app.models.user import User, AdminAuditLog
from app.models.farmer import Farmer, FarmerCropExperience
from app.models.certification import Certification
from app.models.seller import Seller
from app.models.buyer import Buyer
from app.models.otp import OTP
from app.models.category import Category
from app.models.product import Product
from app.models.listing import Listing
from app.models.bid import Bid
from app.models.order import Order
from app.models.wishlist import Wishlist
from app.models.setting import AppSetting
from app.models.auction_winner import AuctionWinner
from app.models.participation_fee import ParticipationFee
from app.models.wallet import FarmerWallet, WalletTransaction
from app.models.commission_fee import CommissionFee
from app.models.transporter import TransporterProfile
from app.models.delivery import Delivery
from app.models.buyer_address import BuyerAddress
from app.models.logistics_pricing import LogisticsConfig
from app.models.pricing import CategoryRule, Promotion, MarketPrice
from app.models.transporter_bid import TransporterBid
from app.models.buyer_requirement import BuyerRequirement
from app.models.review import Review
from app.models.address import Address
from app.models.refresh_token import RefreshToken

# Explicitly initialize mappers to resolve string-based relationships
# This prevents InvalidRequestError during app startup
configure_mappers()
