from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, DECIMAL, Enum, Boolean
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.sql import func
import uuid
import enum
from decimal import Decimal
from app.db.session import Base

class TransactionType(str, enum.Enum):
    CREDIT = "CREDIT"
    DEBIT = "DEBIT"

class TransactionStatus(str, enum.Enum):
    PENDING = "PENDING"
    SUCCESS = "SUCCESS"
    FAILED = "FAILED"

class FarmerWallet(Base):
    __tablename__ = "farmer_wallets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    farmer_id = Column(UUID(as_uuid=True), ForeignKey("farmers.farmer_id"), unique=True, nullable=False, index=True)
    balance = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    locked_balance = Column(DECIMAL(12, 2), default=Decimal("0.00"))  # Dispute escrow freeze
    total_earned = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    total_withdrawn = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    withdrawable = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    farmer = relationship("Farmer", backref="wallet")
    transactions = relationship("WalletTransaction", back_populates="farmer_wallet", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<FarmerWallet(farmer_id='{self.farmer_id}', balance='{self.balance}')>"

class SellerWallet(Base):
    __tablename__ = "seller_wallets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    seller_id = Column(UUID(as_uuid=True), ForeignKey("sellers.seller_id"), unique=True, nullable=False, index=True)
    balance = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    locked_balance = Column(DECIMAL(12, 2), default=Decimal("0.00"))  # Dispute escrow freeze
    total_earned = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    total_withdrawn = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    withdrawable = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    seller = relationship("Seller", backref="wallet")
    transactions = relationship("WalletTransaction", back_populates="seller_wallet", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<SellerWallet(seller_id='{self.seller_id}', balance='{self.balance}')>"

class BuyerWallet(Base):
    __tablename__ = "buyer_wallets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    buyer_id = Column(UUID(as_uuid=True), ForeignKey("buyers.buyer_id"), unique=True, nullable=False, index=True)
    balance = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    withdrawable = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    buyer = relationship("Buyer", backref="wallet")
    transactions = relationship("WalletTransaction", back_populates="buyer_wallet", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<BuyerWallet(buyer_id='{self.buyer_id}', balance='{self.balance}')>"

class TransporterWallet(Base):
    __tablename__ = "transporter_wallets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    transporter_id = Column(Integer, ForeignKey("transporter_profiles.id"), unique=True, nullable=False, index=True)
    balance = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    locked_balance = Column(DECIMAL(12, 2), default=Decimal("0.00"))  # Dispute escrow freeze
    total_earned = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    total_withdrawn = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    withdrawable = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    transporter = relationship("TransporterProfile", backref="wallet")
    transactions = relationship("WalletTransaction", back_populates="transporter_wallet", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<TransporterWallet(transporter_id='{self.transporter_id}', balance='{self.balance}')>"

class PlatformWallet(Base):
    __tablename__ = "platform_wallets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    balance = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    total_commissions = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    total_margins = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    total_platform_fees = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    total_platform_gst = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    total_logistics_gst = Column(DECIMAL(12, 2), default=Decimal("0.00"))
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    transactions = relationship("WalletTransaction", back_populates="platform_wallet", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<PlatformWallet(balance='{self.balance}')>"

class WalletTransaction(Base):
    __tablename__ = "wallet_transactions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    farmer_wallet_id = Column(UUID(as_uuid=True), ForeignKey("farmer_wallets.id"), nullable=True, index=True)
    seller_wallet_id = Column(UUID(as_uuid=True), ForeignKey("seller_wallets.id"), nullable=True, index=True)
    buyer_wallet_id = Column(UUID(as_uuid=True), ForeignKey("buyer_wallets.id"), nullable=True, index=True)
    transporter_wallet_id = Column(UUID(as_uuid=True), ForeignKey("transporter_wallets.id"), nullable=True, index=True)
    platform_wallet_id = Column(UUID(as_uuid=True), ForeignKey("platform_wallets.id"), nullable=True, index=True)
    amount = Column(DECIMAL(12, 2), nullable=False)
    type = Column(String, nullable=False, index=True) # CREDIT, DEBIT
    status = Column(String, default="PENDING", index=True) # PENDING, SUCCESS, FAILED
    order_id = Column(UUID(as_uuid=True), ForeignKey("orders.id"), nullable=True, index=True)
    payout_id = Column(String, nullable=True) # Razorpay Payout ID
    gateway_metadata = Column(JSONB, server_default='{}') # Raw webhooks and bank codes
    description = Column(String, nullable=True)
    # loss_review_id = Column(UUID(as_uuid=True), ForeignKey("loss_reviews.id"), nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    farmer_wallet = relationship("FarmerWallet", back_populates="transactions")
    seller_wallet = relationship("SellerWallet", back_populates="transactions")
    buyer_wallet = relationship("BuyerWallet", back_populates="transactions")
    transporter_wallet = relationship("TransporterWallet", back_populates="transactions")
    platform_wallet = relationship("PlatformWallet", back_populates="transactions")
    order = relationship("Order", backref="wallet_transactions")

    def __repr__(self):
        return f"<WalletTransaction(id='{self.id}', amount='{self.amount}', type='{self.type}')>"

    @property
    def order_title(self) -> str | None:
        if self.order and hasattr(self.order, 'listing') and self.order.listing:
            listing = self.order.listing
            if getattr(listing, 'custom_product_name', None):
                return listing.custom_product_name
            if hasattr(listing, 'product') and listing.product and getattr(listing.product, 'name', None):
                return listing.product.name
            return listing.title
        return None

    @property
    def buyer_name(self) -> str | None:
        if self.order and hasattr(self.order, 'buyer') and self.order.buyer:
            return self.order.buyer.full_name or self.order.buyer.username
        return None
