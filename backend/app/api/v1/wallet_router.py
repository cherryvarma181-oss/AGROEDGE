from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import Any, List, Union, Optional
from uuid import UUID

from app.api import dependencies
from app.models.user import User
from app.models.wallet import FarmerWallet, WalletTransaction
from app.schemas.wallet import FarmerWalletResponse, SellerWalletResponse, BuyerWalletResponse, WalletTransactionResponse, TransporterWalletResponse
from app.services.wallet_service import wallet_service
import logging

logger = logging.getLogger(__name__)

router = APIRouter()

@router.get("/balance")
def get_my_wallet(
    role: Optional[str] = None,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
) -> Any:
    """
    Get the current user's wallet balance and transactions.
    Works for farmers, sellers, and buyers.
    """
    logger.info(f"Wallet /me requested for User ID: {current_user.id}, Role: {role}")
    if role == "farmer":
        if current_user.farmer_profile:
            wallet = wallet_service.get_wallet(db, current_user.farmer_profile.farmer_id)
            if not wallet:
                wallet = FarmerWallet(farmer_id=current_user.farmer_profile.farmer_id)
                db.add(wallet)
                db.commit()
                db.refresh(wallet)
            return FarmerWalletResponse.model_validate(wallet)
        
    if role == "seller":
        if current_user.seller_profile:
            from app.models.wallet import SellerWallet
            wallet = db.query(SellerWallet).filter(SellerWallet.seller_id == current_user.seller_profile.seller_id).first()
            if not wallet:
                wallet = SellerWallet(seller_id=current_user.seller_profile.seller_id)
                db.add(wallet)
                db.commit()
                db.refresh(wallet)
            return SellerWalletResponse.model_validate(wallet)
        
    if role == "buyer":
        if current_user.buyer_profile:
            wallet = wallet_service.get_buyer_wallet(db, current_user.buyer_profile.buyer_id)
            if not wallet:
                from app.models.wallet import BuyerWallet
                wallet = BuyerWallet(buyer_id=current_user.buyer_profile.buyer_id)
                db.add(wallet)
                db.commit()
                db.refresh(wallet)
            return BuyerWalletResponse.model_validate(wallet)
        
    if role == "transporter":
        if current_user.transporter_profile:
            from app.models.wallet import TransporterWallet
            wallet = db.query(TransporterWallet).filter(TransporterWallet.transporter_id == current_user.transporter_profile.id).first()
            if not wallet:
                wallet = TransporterWallet(transporter_id=current_user.transporter_profile.id)
                db.add(wallet)
                db.commit()
                db.refresh(wallet)
            return TransporterWalletResponse.model_validate(wallet)

    # Fallback to order of precedence if role not specified or invalid
    if current_user.farmer_profile and role != "seller" and role != "buyer" and role != "transporter":
        wallet = wallet_service.get_wallet(db, current_user.farmer_profile.farmer_id)
        if not wallet:
            wallet = FarmerWallet(farmer_id=current_user.farmer_profile.farmer_id)
            db.add(wallet)
            db.commit()
            db.refresh(wallet)
        return FarmerWalletResponse.model_validate(wallet)
    
    if current_user.seller_profile and role != "buyer" and role != "transporter":
        from app.models.wallet import SellerWallet
        wallet = db.query(SellerWallet).filter(SellerWallet.seller_id == current_user.seller_profile.seller_id).first()
        if not wallet:
            wallet = SellerWallet(seller_id=current_user.seller_profile.seller_id)
            db.add(wallet)
            db.commit()
            db.refresh(wallet)
        return SellerWalletResponse.model_validate(wallet)
    
    if current_user.buyer_profile and role != "transporter":
        wallet = wallet_service.get_buyer_wallet(db, current_user.buyer_profile.buyer_id)
        if not wallet:
            from app.models.wallet import BuyerWallet
            wallet = BuyerWallet(buyer_id=current_user.buyer_profile.buyer_id)
            db.add(wallet)
            db.commit()
            db.refresh(wallet)
        return BuyerWalletResponse.model_validate(wallet)

    if current_user.transporter_profile:
        from app.models.wallet import TransporterWallet
        wallet = db.query(TransporterWallet).filter(TransporterWallet.transporter_id == current_user.transporter_profile.id).first()
        if not wallet:
            wallet = TransporterWallet(transporter_id=current_user.transporter_profile.id)
            db.add(wallet)
            db.commit()
            db.refresh(wallet)
        return TransporterWalletResponse.model_validate(wallet)

    import uuid
    from decimal import Decimal
    # Return empty skeleton if profile missing
    return {
        "id": uuid.uuid4(),
        "farmer_id": uuid.uuid4(),
        "buyer_id": uuid.uuid4(),
        "seller_id": uuid.uuid4(),
        "transporter_id": 0,
        "balance": Decimal("0.00"),
        "locked_balance": Decimal("0.00"),
        "total_earned": Decimal("0.00"),
        "total_withdrawn": Decimal("0.00"),
        "withdrawable": False,
        "transactions": []
    }

@router.get("/transactions", response_model=List[WalletTransactionResponse])
def get_my_transactions(
    role: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
) -> Any:
    """
    Get the transaction history for the current user's wallet.
    """
    logger.info(f"Wallet /transactions requested for User ID: {current_user.id}, Role: {role}, skip: {skip}, limit: {limit}")
    wallet = None
    if role == "farmer" and current_user.farmer_profile:
        wallet = wallet_service.get_wallet(db, current_user.farmer_profile.farmer_id)
    elif role == "seller" and current_user.seller_profile:
        from app.models.wallet import SellerWallet
        wallet = db.query(SellerWallet).filter(SellerWallet.seller_id == current_user.seller_profile.seller_id).first()
    elif role == "buyer" and current_user.buyer_profile:
        wallet = wallet_service.get_buyer_wallet(db, current_user.buyer_profile.buyer_id)
    elif role == "transporter" and current_user.transporter_profile:
        from app.models.wallet import TransporterWallet
        wallet = db.query(TransporterWallet).filter(TransporterWallet.transporter_id == current_user.transporter_profile.id).first()
    elif current_user.farmer_profile and role != "seller" and role != "buyer" and role != "transporter":
        wallet = wallet_service.get_wallet(db, current_user.farmer_profile.farmer_id)
    elif current_user.seller_profile and role != "buyer" and role != "transporter":
        from app.models.wallet import SellerWallet
        wallet = db.query(SellerWallet).filter(SellerWallet.seller_id == current_user.seller_profile.seller_id).first()
    elif current_user.buyer_profile and role != "transporter":
        wallet = wallet_service.get_buyer_wallet(db, current_user.buyer_profile.buyer_id)
    elif current_user.transporter_profile:
        from app.models.wallet import TransporterWallet
        wallet = db.query(TransporterWallet).filter(TransporterWallet.transporter_id == current_user.transporter_profile.id).first()

    if not wallet:
        return []
        
    from app.models.wallet import WalletTransaction
    from sqlalchemy import or_
    
    return db.query(WalletTransaction).filter(
        or_(
            WalletTransaction.farmer_wallet_id == wallet.id,
            WalletTransaction.seller_wallet_id == wallet.id,
            WalletTransaction.buyer_wallet_id == wallet.id,
            WalletTransaction.transporter_wallet_id == wallet.id
        )
    ).order_by(WalletTransaction.created_at.desc()).offset(skip).limit(limit).all()

@router.post("/withdraw", status_code=status.HTTP_202_ACCEPTED)
def request_withdrawal(
    role: Optional[str] = None,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
) -> Any:
    """
    Manually initiate a payout of the current wallet balance.
    """
    logger.info(f"Wallet /withdraw requested for User ID: {current_user.id}, Role: {role}")
    if not current_user.farmer_profile and not current_user.seller_profile and not current_user.transporter_profile and not current_user.buyer_profile:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only farmers, sellers, buyers, and transporters can withdraw funds"
        )
    
    if role == "farmer":
        profile = current_user.farmer_profile
    elif role == "seller":
        profile = current_user.seller_profile
    elif role == "transporter":
        profile = current_user.transporter_profile
    elif role == "buyer":
        profile = current_user.buyer_profile
    else:
        profile = current_user.farmer_profile or current_user.seller_profile or current_user.transporter_profile or current_user.buyer_profile
        
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Profile not found for the requested role"
        )
    if not profile.bank_account_number or not profile.ifsc_code:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please update your bank details in your profile before withdrawing"
        )
        
    if not profile.bank_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your bank account is not yet verified by the admin. Please wait for verification before withdrawing."
        )
        
    try:
        if role == "farmer" and current_user.farmer_profile:
            wallet = wallet_service.get_wallet(db, current_user.farmer_profile.farmer_id)
            if not wallet or wallet.balance <= 0:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No balance available for withdrawal")
            wallet_service.initiate_payout(db, current_user.farmer_profile.farmer_id)
            return {"message": "Withdrawal request initiated successfully"}
            
        if role == "seller" and current_user.seller_profile:
            from app.models.wallet import SellerWallet
            wallet = db.query(SellerWallet).filter(SellerWallet.seller_id == current_user.seller_profile.seller_id).first()
            if not wallet or wallet.balance <= 0:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No balance available for withdrawal")
            wallet_service.initiate_seller_payout(db, current_user.seller_profile.seller_id)
            return {"message": "Withdrawal request initiated successfully"}
            
        if role == "buyer" and current_user.buyer_profile:
            from app.models.wallet import BuyerWallet
            wallet = db.query(BuyerWallet).filter(BuyerWallet.buyer_id == current_user.buyer_profile.buyer_id).first()
            if not wallet or wallet.balance <= 0:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No balance available for withdrawal")
            wallet_service.initiate_buyer_payout(db, current_user.buyer_profile.buyer_id)
            return {"message": "Withdrawal request initiated successfully"}
            
        if role == "transporter" and current_user.transporter_profile:
            from app.models.wallet import TransporterWallet
            wallet = db.query(TransporterWallet).filter(TransporterWallet.transporter_id == current_user.transporter_profile.id).first()
            if not wallet or wallet.balance <= 0:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No balance available for withdrawal")
            wallet_service.initiate_transporter_payout(db, current_user.transporter_profile.id)
            return {"message": "Withdrawal request initiated successfully"}

        # Fallback to default precedence
        if current_user.farmer_profile:
            wallet = wallet_service.get_wallet(db, current_user.farmer_profile.farmer_id)
            if not wallet or wallet.balance <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="No balance available for withdrawal"
                )
            wallet_service.initiate_payout(db, current_user.farmer_profile.farmer_id)
        elif current_user.seller_profile:
            from app.models.wallet import SellerWallet
            wallet = db.query(SellerWallet).filter(SellerWallet.seller_id == current_user.seller_profile.seller_id).first()
            if not wallet or wallet.balance <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="No balance available for withdrawal"
                )
            wallet_service.initiate_seller_payout(db, current_user.seller_profile.seller_id)
        elif current_user.transporter_profile:
            from app.models.wallet import TransporterWallet
            wallet = db.query(TransporterWallet).filter(TransporterWallet.transporter_id == current_user.transporter_profile.id).first()
            if not wallet or wallet.balance <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="No balance available for withdrawal"
                )
            wallet_service.initiate_transporter_payout(db, current_user.transporter_profile.id)
        elif current_user.buyer_profile:
            from app.models.wallet import BuyerWallet
            wallet = db.query(BuyerWallet).filter(BuyerWallet.buyer_id == current_user.buyer_profile.buyer_id).first()
            if not wallet or wallet.balance <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="No balance available for withdrawal"
                )
            wallet_service.initiate_buyer_payout(db, current_user.buyer_profile.buyer_id)
        return {"message": "Withdrawal request initiated successfully"}
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )

@router.post("/repair-balance", status_code=status.HTTP_200_OK)
def repair_wallet_balance(
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
) -> Any:
    """
    Recalculates and corrects the wallet balance from the actual transaction ledger.
    Useful when balance shows ₹0 but total_earned > total_withdrawn (balance desync).
    """
    logger.info(f"Wallet /repair-balance requested for User ID: {current_user.id}")
    if not current_user.farmer_profile:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only farmers can use this endpoint. Sellers and transporters contact support."
        )
    result = wallet_service.recalculate_wallet_balance(db, current_user.farmer_profile.farmer_id)
    if "error" in result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=result["error"])
    return result
