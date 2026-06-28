from pydantic import BaseModel, Field
from typing import Optional, List
from uuid import UUID
from datetime import datetime
from decimal import Decimal

class WalletTransactionBase(BaseModel):
    amount: Decimal
    type: str # CREDIT, DEBIT
    description: Optional[str] = None

class WalletTransactionResponse(WalletTransactionBase):
    id: UUID
    farmer_wallet_id: Optional[UUID] = Field(None, exclude=True)
    seller_wallet_id: Optional[UUID] = Field(None, exclude=True)
    buyer_wallet_id: Optional[UUID] = Field(None, exclude=True)
    transporter_wallet_id: Optional[UUID] = Field(None, exclude=True)
    status: str # PENDING, SUCCESS, FAILED
    order_id: Optional[UUID] = None
    order_title: Optional[str] = None
    buyer_name: Optional[str] = None
    payout_id: Optional[str] = Field(None, exclude=True)
    created_at: datetime

    class Config:
        from_attributes = True

class FarmerWalletBase(BaseModel):
    balance: Decimal = Field(default=Decimal("0.00"))
    locked_balance: Decimal = Field(default=Decimal("0.00"))
    total_earned: Decimal = Field(default=Decimal("0.00"))
    total_withdrawn: Decimal = Field(default=Decimal("0.00"), exclude=True)
    withdrawable: bool = Field(default=True, exclude=True)

class FarmerWalletResponse(FarmerWalletBase):
    id: UUID = Field(..., exclude=True)
    farmer_id: UUID = Field(..., exclude=True)
    updated_at: Optional[datetime] = Field(None, exclude=True)
    transactions: List[WalletTransactionResponse] = Field(default=[], exclude=True)

    class Config:
        from_attributes = True

class SellerWalletBase(BaseModel):
    balance: Decimal = Field(default=Decimal("0.00"))
    locked_balance: Decimal = Field(default=Decimal("0.00"))
    total_earned: Decimal = Field(default=Decimal("0.00"))
    total_withdrawn: Decimal = Field(default=Decimal("0.00"), exclude=True)
    withdrawable: bool = Field(default=True, exclude=True)

class SellerWalletResponse(SellerWalletBase):
    id: UUID = Field(..., exclude=True)
    seller_id: UUID = Field(..., exclude=True)
    updated_at: Optional[datetime] = Field(None, exclude=True)
    transactions: List[WalletTransactionResponse] = Field(default=[], exclude=True)

    class Config:
        from_attributes = True

class BuyerWalletBase(BaseModel):
    balance: Decimal = Field(default=Decimal("0.00"))
    locked_balance: Decimal = Field(default=Decimal("0.00"))
    withdrawable: bool = Field(default=False, exclude=True)

class BuyerWalletResponse(BuyerWalletBase):
    id: UUID = Field(..., exclude=True)
    buyer_id: UUID = Field(..., exclude=True)
    updated_at: Optional[datetime] = Field(None, exclude=True)
    transactions: List[WalletTransactionResponse] = Field(default=[], exclude=True)

    class Config:
        from_attributes = True

class TransporterWalletBase(BaseModel):
    balance: Decimal = Field(default=Decimal("0.00"))
    locked_balance: Decimal = Field(default=Decimal("0.00"))
    total_earned: Decimal = Field(default=Decimal("0.00"))
    total_withdrawn: Decimal = Field(default=Decimal("0.00"), exclude=True)
    withdrawable: bool = Field(default=True, exclude=True)

class TransporterWalletResponse(TransporterWalletBase):
    id: UUID = Field(..., exclude=True)
    transporter_id: int = Field(..., exclude=True)
    updated_at: Optional[datetime] = Field(None, exclude=True)
    transactions: List[WalletTransactionResponse] = Field(default=[], exclude=True)

    class Config:
        from_attributes = True
