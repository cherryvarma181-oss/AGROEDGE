"""
dispute_service.py
==================
Core service for all dispute operations on Vaman platform.

RULE: NO automated resolution. Every dispute decision is made by a human Admin.
The service only handles:
  - Raising a dispute + freezing wallet funds
  - Accepting counter-evidence
  - Admin judgment execution (approve / reject / partial)
  - Appeal submission
  - Wallet freeze / clawback / release
  - Audit logging
"""

from sqlalchemy.orm import Session, joinedload, selectinload
from sqlalchemy import func as sqlfunc
from decimal import Decimal
from datetime import datetime, timezone, timedelta
from typing import Optional
from uuid import UUID

from app.models.dispute import (
    Dispute, DisputeEvidence, DisputeMessage, DisputeAuditLog
)
from app.models.wallet import (
    FarmerWallet, SellerWallet, TransporterWallet, BuyerWallet
)
from app.models.order import Order
from app.models.user import User


# ─────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────

def _log_audit(db: Session, dispute: Dispute, action: str,
               performed_by_id: Optional[int] = None,
               old_value: dict = None, new_value: dict = None,
               ip_address: str = None):
    """Write an immutable audit log entry."""
    log = DisputeAuditLog(
        dispute_id    = dispute.id,
        action        = action,
        performed_by  = performed_by_id,
        old_value     = old_value or {},
        new_value     = new_value or {},
        ip_address    = ip_address,
    )
    db.add(log)


def _post_system_message(db: Session, dispute: Dispute, message: str):
    """Post an automated system message to the dispute chat thread."""
    msg = DisputeMessage(
        dispute_id = dispute.id,
        sender_id  = None,
        message    = message,
        is_admin   = False,
        is_system  = True,
    )
    db.add(msg)


def _calculate_severity(order_amount: Decimal, issue_type: str) -> str:
    """Auto-calculate dispute severity based on order value and issue type."""
    if order_amount > 5000 or issue_type == "NON_DELIVERY":
        return "HIGH"
    elif order_amount >= 500:
        return "MEDIUM"
    return "LOW"


def _calculate_sla_deadline(tier: int) -> datetime:
    """SLA deadlines: Tier 1 = 24h, Tier 2 = 72h."""
    hours = 24 if tier == 1 else 72
    return datetime.now(timezone.utc) + timedelta(hours=hours)


def _get_target_wallet(db: Session, user_id: int):
    """
    Return the wallet belonging to the target user.
    Checks Farmer → Seller → Transporter wallets.
    Returns (wallet, wallet_type) tuple.
    """
    from app.models.farmer import Farmer
    from app.models.seller import Seller
    from app.models.transporter import TransporterProfile

    farmer = db.query(Farmer).filter(Farmer.user_id == user_id).first()
    if farmer:
        w = db.query(FarmerWallet).filter(FarmerWallet.farmer_id == farmer.farmer_id).first()
        if w:
            return w, "farmer"

    seller = db.query(Seller).filter(Seller.user_id == user_id).first()
    if seller:
        w = db.query(SellerWallet).filter(SellerWallet.seller_id == seller.seller_id).first()
        if w:
            return w, "seller"

    transporter = db.query(TransporterProfile).filter(TransporterProfile.user_id == user_id).first()
    if transporter:
        w = db.query(TransporterWallet).filter(TransporterWallet.transporter_id == transporter.id).first()
        if w:
            return w, "transporter"

    return None, None


def _get_claimant_wallet(db: Session, user_id: int):
    """Return the wallet for the claimant (could be Buyer, Farmer, or Seller). Auto-creates if missing."""
    from app.models.buyer import Buyer
    from app.models.farmer import Farmer
    from app.models.seller import Seller
    from app.models.wallet import BuyerWallet, FarmerWallet, SellerWallet
    from decimal import Decimal

    # 1. Try Buyer
    buyer = db.query(Buyer).filter(Buyer.user_id == user_id).first()
    if buyer:
        wallet = db.query(BuyerWallet).filter(BuyerWallet.buyer_id == buyer.buyer_id).first()
        if not wallet:
            wallet = BuyerWallet(buyer_id=buyer.buyer_id, balance=Decimal("0.00"))
            db.add(wallet)
            db.flush()
        return wallet, "buyer"

    # 2. Try Farmer
    farmer = db.query(Farmer).filter(Farmer.user_id == user_id).first()
    if farmer:
        wallet = db.query(FarmerWallet).filter(FarmerWallet.farmer_id == farmer.farmer_id).first()
        if not wallet:
            wallet = FarmerWallet(farmer_id=farmer.farmer_id, balance=Decimal("0.00"))
            db.add(wallet)
            db.flush()
        return wallet, "farmer"

    # 3. Try Seller
    seller = db.query(Seller).filter(Seller.user_id == user_id).first()
    if seller:
        wallet = db.query(SellerWallet).filter(SellerWallet.seller_id == seller.seller_id).first()
        if not wallet:
            wallet = SellerWallet(seller_id=seller.seller_id, balance=Decimal("0.00"))
            db.add(wallet)
            db.flush()
        return wallet, "seller"

    return None, None


# ─────────────────────────────────────────────────────────────
# SLA HELPERS
# ─────────────────────────────────────────────────────────────

def is_dispute_window_expired(db: Session, order, settings_dict: dict = None) -> tuple[bool, float]:
    """Returns (is_expired: bool, allowed_hours: float)"""
    if order.status not in ["DELIVERED", "COMPLETED", "CONFIRMED"]:
        return False, 0.0
        
    from app.models.setting import AppSetting
    from decimal import Decimal
    from datetime import datetime, timezone
    
    if settings_dict is None:
        setting_keys = [
            "premium_dispute_trust_score_threshold",
            "premium_dispute_order_value_threshold",
            "premium_dispute_window_hours",
            "premium_dispute_window_minutes",
            "standard_dispute_window_hours",
            "standard_dispute_window_minutes"
        ]
        settings = db.query(AppSetting).filter(AppSetting.key.in_(setting_keys)).all()
        settings_dict = {s.key: s.value for s in settings}

    def get_setting(key, default_val):
        return settings_dict.get(key, default_val)

    score_threshold = int(get_setting("premium_dispute_trust_score_threshold", 80))
    value_threshold = Decimal(get_setting("premium_dispute_order_value_threshold", "20000"))
    
    premium_hours = int(get_setting("premium_dispute_window_hours", 24))
    premium_mins = int(get_setting("premium_dispute_window_minutes", 0))
    total_premium_hours = premium_hours + (premium_mins / 60.0)
    
    standard_hours = int(get_setting("standard_dispute_window_hours", 12))
    standard_mins = int(get_setting("standard_dispute_window_minutes", 0))
    total_standard_hours = standard_hours + (standard_mins / 60.0)
    
    trust_score = 0
    if hasattr(order, 'buyer') and order.buyer and hasattr(order.buyer, 'credit_score') and order.buyer.credit_score:
        buyer_record = order.buyer.credit_score
        if isinstance(buyer_record, dict) and "score" in buyer_record:
            trust_score = buyer_record["score"]
        elif hasattr(buyer_record, "score"):
            trust_score = buyer_record.score
            
    order_amount = getattr(order, 'total_amount', None) or getattr(order, 'total_price', None) or Decimal("0.00")
    
    is_premium = (trust_score >= score_threshold) and (order_amount >= value_threshold)
    allowed_hours = total_premium_hours if is_premium else total_standard_hours
    
    if hasattr(order, 'delivery') and order.delivery and getattr(order.delivery, 'actual_delivery_time', None):
        start_time = order.delivery.actual_delivery_time
        if start_time.tzinfo is None:
            start_time = start_time.replace(tzinfo=timezone.utc)
            
        time_elapsed = (datetime.now(timezone.utc) - start_time).total_seconds() / 3600.0
        if time_elapsed > allowed_hours:
            return True, allowed_hours
    return False, allowed_hours

# ─────────────────────────────────────────────────────────────
# RAISE DISPUTE — Step 1: Intake + Freeze
# ─────────────────────────────────────────────────────────────

def raise_dispute(
    db: Session,
    order_id: UUID,
    raised_by_id: int,
    against_user_id: int,
    issue_type: str,
    claimant_summary: Optional[str],
    ip_address: Optional[str] = None,
) -> Dispute:
    """
    Create a new dispute, auto-calculate severity and SLA,
    freeze the disputed amount in the target's wallet.
    """
    order = db.query(Order).options(
        joinedload(Order.buyer).joinedload(User.credit_score_record),
        joinedload(Order.delivery)
    ).filter(Order.id == order_id).first()
    if not order:
        raise ValueError("Order not found.")

    # Check for existing open dispute on this order
    existing = db.query(Dispute).filter(
        Dispute.order_id == order_id,
        Dispute.status.notin_(["RESOLVED_REFUNDED", "RESOLVED_REJECTED", "RESOLVED_PARTIAL", "CLOSED"])
    ).first()
    if existing:
        raise ValueError("An active dispute already exists for this order.")

    # Restrict disputes to delivered/completed orders
    if order.status not in ["DELIVERED", "COMPLETED", "CONFIRMED"]:
        raise ValueError("Disputes can only be raised for delivered or completed orders.")

    # --- NEW DISPUTE SLA TIMING LOGIC ---
    expired, allowed_hours = is_dispute_window_expired(db, order)
    if expired:
        if allowed_hours >= 1:
            h = int(allowed_hours)
            m = round((allowed_hours - h) * 60)
            if m > 0:
                time_str = f"{h} hour{'s' if h > 1 else ''} and {m} minute{'s' if m > 1 else ''}"
            else:
                time_str = f"{h} hour{'s' if h > 1 else ''}"
        else:
            m = round(allowed_hours * 60)
            time_str = f"{m} minute{'s' if m > 1 else ''}"
            
        raise ValueError(f"Dispute window expired. Based on your account standing and order value, you had {time_str} after delivery to raise a claim.")
    # ------------------------------------

    from decimal import Decimal
    order_amount = order.total_amount or order.total_price or Decimal("0.00")
    severity = _calculate_severity(order_amount, issue_type)
    tier = 2 if (order_amount > 10000) else 1
    sla_deadline = _calculate_sla_deadline(tier)
    
    # Calculate target's maximum liability based on role
    target_user = db.query(User).filter(User.id == against_user_id).first()
    is_transporter = "transporter" in [r.lower() for r in target_user.roles] if target_user and target_user.roles else False
    
    delivery_fee = order.delivery_fee or Decimal("0.00")
    platform_fee = order.platform_fee or Decimal("0.00")
    platform_gst = order.platform_gst or Decimal("0.00")
    logistics_gst = order.logistics_gst or Decimal("0.00")
    
    if is_transporter:
        # Transporter is only liable for the shipping fee
        locked_amount = delivery_fee
    else:
        # Farmer/Seller is only liable for the item value (excluding shipping and platform taxes)
        item_total = order_amount - delivery_fee - platform_fee - platform_gst - logistics_gst
        locked_amount = max(item_total, Decimal("0.00"))
        
    # If for some reason locked_amount is 0 (e.g. free shipping), fallback to a sensible minimum or original order_amount
    if locked_amount <= 0:
        locked_amount = order_amount

    dispute = Dispute(
        order_id         = order_id,
        raised_by_id     = raised_by_id,
        against_user_id  = against_user_id,
        issue_type       = issue_type,
        severity         = severity,
        tier             = tier,
        status           = "OPEN",
        locked_amount    = locked_amount,
        claimant_summary = claimant_summary,
        sla_deadline     = sla_deadline,
    )
    db.add(dispute)
    db.flush()  # Get the ID before committing

    # FREEZE target wallet
    _freeze_disputed_funds(db, dispute, ip_address)

    # Post system message
    _post_system_message(db, dispute,
        f"Dispute raised for Order #{str(order_id)[:8]}. "
        f"Severity: {severity}. SLA deadline: {sla_deadline.strftime('%Y-%m-%d %H:%M UTC')}."
    )

    # Audit log
    _log_audit(db, dispute, "STATUS_CHANGED",
        performed_by_id=raised_by_id,
        old_value={"status": None},
        new_value={"status": "OPEN", "severity": severity},
        ip_address=ip_address,
    )

    db.commit()
    db.refresh(dispute)

    # Notify the target user that a dispute was raised against them
    try:
        from app.services.notification_service import notification_service
        notification_service.notify_user(
            db,
            dispute.against_user_id,
            "DISPUTE_RAISED",
            f"A dispute has been raised against you for Order #{str(order_id)[:8]}.",
            {"dispute_id": str(dispute.id), "order_id": str(order_id)}
        )
        # Notify admins
        notification_service.emit_admin_notification(
            db,
            f"URGENT: New Dispute (Tier {tier}, Severity {severity}) raised for Order #{str(order_id)[:8]}.",
            "NEW_DISPUTE_ADMIN",
            "/admin/dashboard?tab=disputes"
        )
    except Exception as e:
        print(f"Warning: Failed to send dispute notification: {e}")

    return dispute


# ─────────────────────────────────────────────────────────────
# WALLET OPERATIONS
# ─────────────────────────────────────────────────────────────

def _freeze_disputed_funds(db: Session, dispute: Dispute, ip_address: str = None):
    """Move disputed amount from available balance → locked_balance, unless already in Escrow."""
    wallet, wallet_type = _get_target_wallet(db, dispute.against_user_id)
    if not wallet:
        return  # Target may be a buyer — no freeze needed

    amount = Decimal(str(dispute.locked_amount))
    
    # Check if we already escrowed this order
    from app.models.wallet import WalletTransaction
    escrow_tx = db.query(WalletTransaction).filter(
        WalletTransaction.order_id == dispute.order_id,
        WalletTransaction.description.like("Escrow Held%")
    ).first()

    if escrow_tx:
        # Funds are already in locked_balance from Escrow.
        # Check if they were already released by the sweeper
        release_tx = db.query(WalletTransaction).filter(
            WalletTransaction.order_id == dispute.order_id,
            WalletTransaction.description.like("Escrow Released%")
        ).first()
        
        if not release_tx:
            # Still in locked_balance. We don't need to freeze again.
            _log_audit(db, dispute, "WALLET_FROZEN",
                new_value={"frozen": str(amount), "wallet_type": wallet_type, "note": "Already in Escrow"},
                ip_address=ip_address,
            )
            return

    # FIX: Cap the freeze to the actual available balance — never let balance go negative
    current_balance = wallet.balance or Decimal("0.00")
    actual_freeze = min(amount, current_balance)
    if actual_freeze < amount:
        print(f"WARNING: Dispute freeze capped — wallet has {current_balance}, needed {amount}. "
              f"Adjusting locked_amount for dispute {dispute.id}.")
        # Adjust dispute's locked_amount to match what we can actually freeze
        dispute.locked_amount = actual_freeze

    wallet.balance = current_balance - actual_freeze
    wallet.locked_balance = (wallet.locked_balance or Decimal("0.00")) + actual_freeze

    _log_audit(db, dispute, "WALLET_FROZEN",
        new_value={"frozen": str(actual_freeze), "wallet_type": wallet_type},
        ip_address=ip_address,
    )


def release_frozen_funds(db: Session, dispute: Dispute, admin_id: int, ip_address: str = None):
    """
    RESOLVED_REJECTED: Move locked_balance back to available balance.
    Called when Admin rejects the claim.
    """
    wallet, wallet_type = _get_target_wallet(db, dispute.against_user_id)
    if not wallet:
        return

    amount = Decimal(str(dispute.locked_amount or "0.00"))
    current_locked = wallet.locked_balance or Decimal("0.00")
    # FIX: Never let locked_balance go negative
    actual_release = min(amount, current_locked)
    wallet.locked_balance = current_locked - actual_release
    wallet.balance = (wallet.balance or Decimal("0.00")) + actual_release

    _log_audit(db, dispute, "WALLET_RELEASED",
        performed_by_id=admin_id,
        new_value={"released": str(amount), "wallet_type": wallet_type},
        ip_address=ip_address,
    )
def execute_clawback(db: Session, dispute: Dispute, refund_amount: Decimal,
                     admin_id: int, ip_address: str = None, penalty_amount: Decimal = Decimal("0.00")):
    """
    RESOLVED_REFUNDED (Redesigned):
    Determines fault based on dispute target.
    Innocent party: Escrow is released to available balance.
    Guilty party: Escrow is clawed back, AND they pay the penalty_amount from available balance.
    """
    from app.models.wallet import WalletTransaction, PlatformWallet
    from app.models.delivery import Delivery
    from app.models.transporter import TransporterProfile
    from app.models.setting import AppSetting

    order = dispute.order
    if not order:
        order = db.query(Order).filter(Order.id == dispute.order_id).first()
    
    if not order:
        raise ValueError("Order not found for dispute clawback.")

    listing = order.listing
    claimant_wallet, claimant_wallet_type = _get_claimant_wallet(db, dispute.raised_by_id)

    # 1. Calculate Shares and Margins
    commission_pct = listing.commission_percent
    if commission_pct is None:
        comm_setting = db.query(AppSetting).filter(AppSetting.key == "commission_fee_percent").first()
        commission_pct = Decimal(comm_setting.value) if comm_setting else Decimal("0")
    farmer_share = order.total_price * (Decimal("1") - (commission_pct / Decimal("100.0")))
    seller_commission = order.total_price - farmer_share

    transporter_share = Decimal("0.00")
    transporter_commission = Decimal("0.00")
    delivery_fee = order.delivery_fee or Decimal("0.00")

    delivery = db.query(Delivery).filter(Delivery.order_id == order.id).first()
    has_transporter = False
    transporter_user_id = None
    if delivery and delivery.transporter_id:
        transporter_profile = db.query(TransporterProfile).filter(TransporterProfile.id == delivery.transporter_id).first()
        if transporter_profile:
            has_transporter = True
            transporter_user_id = transporter_profile.user_id
            
            t_comm_setting = db.query(AppSetting).filter(AppSetting.key == "transporter_commission_percent").first()
            t_comm_pct = Decimal(t_comm_setting.value) if t_comm_setting else Decimal("5.0")
            
            transporter_commission = delivery_fee * (t_comm_pct / Decimal("100.0"))
            transporter_share = delivery_fee - transporter_commission

    # Target wallets
    seller_wallet, seller_wallet_type = _get_target_wallet(db, listing.seller_user_id)
    transporter_wallet, transporter_wallet_type = None, None
    if has_transporter:
        transporter_wallet, transporter_wallet_type = _get_target_wallet(db, transporter_user_id)
    
    platform_wallet = db.query(PlatformWallet).first()

    # Determine Fault
    is_seller_fault = (dispute.against_user_id == listing.seller_user_id)
    is_transporter_fault = has_transporter and (dispute.against_user_id == transporter_user_id)

    if not is_seller_fault and not is_transporter_fault:
        # Fallback to legacy behavior if fault is ambiguous
        is_seller_fault = True
        is_transporter_fault = True

    platform_debit = Decimal("0.00")

    # --- 2. SELLER LOGIC ---
    if seller_wallet and farmer_share > 0:
        if is_seller_fault:
            # Seller is at fault: Clawback product share from locked
            current_locked = seller_wallet.locked_balance or Decimal("0.00")
            actual_deduct = min(farmer_share, current_locked)
            seller_wallet.locked_balance = current_locked - actual_deduct
            
            if actual_deduct > 0:
                tx = WalletTransaction(
                    amount=actual_deduct, type="DEBIT", status="SUCCESS", order_id=order.id, 
                    description=f"Dispute Clawback - Product Share (Case #{str(dispute.id)[:8]})"
                )
                if seller_wallet_type == "seller": tx.seller_wallet_id = seller_wallet.id
                elif seller_wallet_type == "transporter": tx.transporter_wallet_id = seller_wallet.id
                elif seller_wallet_type == "farmer": tx.farmer_wallet_id = seller_wallet.id
                db.add(tx)
                
            # Platform reverses seller commission
            platform_debit += seller_commission
            
            # Platform eats the cost of the delivery fee to make the buyer whole
            if has_transporter and delivery_fee > 0 and not is_transporter_fault:
                platform_debit += delivery_fee
                
            # Apply Admin-defined Penalty
            actual_penalty = min(penalty_amount, delivery_fee) if has_transporter and not is_transporter_fault else Decimal("0.00")
            if actual_penalty > 0:
                seller_wallet.balance = (seller_wallet.balance or Decimal("0.00")) - actual_penalty
                platform_debit -= actual_penalty
                tx_penalty = WalletTransaction(
                    amount=actual_penalty, type="DEBIT", status="SUCCESS", order_id=order.id, 
                    description=f"Dispute Penalty (Case #{str(dispute.id)[:8]})"
                )
                if seller_wallet_type == "seller": tx_penalty.seller_wallet_id = seller_wallet.id
                elif seller_wallet_type == "transporter": tx_penalty.transporter_wallet_id = seller_wallet.id
                elif seller_wallet_type == "farmer": tx_penalty.farmer_wallet_id = seller_wallet.id
                db.add(tx_penalty)
        else:
            # Seller is innocent: Release their product share to available balance
            current_locked = seller_wallet.locked_balance or Decimal("0.00")
            actual_release = min(farmer_share, current_locked)
            seller_wallet.locked_balance = current_locked - actual_release
            seller_wallet.balance = (seller_wallet.balance or Decimal("0.00")) + actual_release
            
            if actual_release > 0:
                tx = WalletTransaction(
                    amount=actual_release, type="CREDIT", status="SUCCESS", order_id=order.id, 
                    description=f"Escrow Released (Innocent in Case #{str(dispute.id)[:8]})"
                )
                if seller_wallet_type == "seller": tx.seller_wallet_id = seller_wallet.id
                elif seller_wallet_type == "transporter": tx.transporter_wallet_id = seller_wallet.id
                elif seller_wallet_type == "farmer": tx.farmer_wallet_id = seller_wallet.id
                db.add(tx)

    # --- 3. TRANSPORTER LOGIC ---
    if transporter_wallet and transporter_share > 0:
        if is_transporter_fault:
            # Transporter is at fault: Clawback delivery share from locked
            current_locked = transporter_wallet.locked_balance or Decimal("0.00")
            actual_deduct = min(transporter_share, current_locked)
            transporter_wallet.locked_balance = current_locked - actual_deduct
            
            if actual_deduct > 0:
                tx = WalletTransaction(
                    amount=actual_deduct, type="DEBIT", status="SUCCESS", order_id=order.id, 
                    description=f"Dispute Clawback - Delivery Share (Case #{str(dispute.id)[:8]})", 
                    transporter_wallet_id=transporter_wallet.id
                )
                db.add(tx)
                
            # Platform reverses transporter commission
            platform_debit += transporter_commission

            # Platform eats the cost of the product to make the buyer whole
            if order.total_price > 0 and not is_seller_fault:
                platform_debit += order.total_price
                
            # Apply Admin-defined Penalty
            actual_penalty = min(penalty_amount, order.total_price) if not is_seller_fault else Decimal("0.00")
            if actual_penalty > 0:
                transporter_wallet.balance = (transporter_wallet.balance or Decimal("0.00")) - actual_penalty
                platform_debit -= actual_penalty
                tx_penalty = WalletTransaction(
                    amount=actual_penalty, type="DEBIT", status="SUCCESS", order_id=order.id, 
                    description=f"Dispute Penalty (Case #{str(dispute.id)[:8]})", 
                    transporter_wallet_id=transporter_wallet.id
                )
                db.add(tx_penalty)
                
        else:
            # Transporter is innocent: Release their delivery share to available balance
            current_locked = transporter_wallet.locked_balance or Decimal("0.00")
            actual_release = min(transporter_share, current_locked)
            transporter_wallet.locked_balance = current_locked - actual_release
            transporter_wallet.balance = (transporter_wallet.balance or Decimal("0.00")) + actual_release
            
            if actual_release > 0:
                tx = WalletTransaction(
                    amount=actual_release, type="CREDIT", status="SUCCESS", order_id=order.id, 
                    description=f"Escrow Released (Innocent in Case #{str(dispute.id)[:8]})", 
                    transporter_wallet_id=transporter_wallet.id
                )
                db.add(tx)

    # --- 4. PLATFORM LOGIC ---
    if platform_wallet and platform_debit > 0:
        platform_wallet.balance = (platform_wallet.balance or Decimal("0.00")) - platform_debit
        platform_wallet.total_commissions = (platform_wallet.total_commissions or Decimal("0.00")) - platform_debit
        
        tx = WalletTransaction(
            platform_wallet_id=platform_wallet.id, amount=platform_debit, type="DEBIT", 
            status="SUCCESS", order_id=order.id, 
            description=f"Dispute Refund - Platform Debit / Deficit Covered (Case #{str(dispute.id)[:8]})"
        )
        db.add(tx)

    # Delete CommissionFee record to update stats/revenue correctly (Only if seller at fault)
    if is_seller_fault:
        from app.models.commission_fee import CommissionFee
        db.query(CommissionFee).filter(CommissionFee.order_id == order.id).delete()

    # --- 5. BUYER REFUND LOGIC ---
    total_refund = order.total_price + delivery_fee
    if claimant_wallet and total_refund > 0:
        claimant_wallet.balance = (claimant_wallet.balance or Decimal("0.00")) + total_refund
        tx = WalletTransaction(
            amount=total_refund, type="CREDIT", status="SUCCESS", order_id=order.id, 
            description=f"Dispute Wallet Refund (Case #{str(dispute.id)[:8]})"
        )
        if claimant_wallet_type == "buyer": tx.buyer_wallet_id = claimant_wallet.id
        elif claimant_wallet_type == "farmer": tx.farmer_wallet_id = claimant_wallet.id
        elif claimant_wallet_type == "seller": tx.seller_wallet_id = claimant_wallet.id
        db.add(tx)

    dispute.refund_amount = total_refund

    _log_audit(db, dispute, "CLAWBACK_EXECUTED",
        performed_by_id=admin_id,
        new_value={"refunded": str(total_refund), "to_user": dispute.raised_by_id, "seller_fault": is_seller_fault, "transporter_fault": is_transporter_fault},
        ip_address=ip_address,
    )


def execute_partial_settlement(db: Session, dispute: Dispute, refund_portion: Decimal,
                                admin_id: int, ip_address: str = None):
    """
    RESOLVED_PARTIAL: Refund a portion to buyer, release remainder to target.
    """
    wallet, wallet_type = _get_target_wallet(db, dispute.against_user_id)
    claimant_wallet, claimant_wallet_type = _get_claimant_wallet(db, dispute.raised_by_id)

    locked = Decimal(str(dispute.locked_amount or "0.00"))
    remainder = locked - refund_portion

    from app.models.wallet import WalletTransaction

    if wallet:
        current_locked = wallet.locked_balance or Decimal("0.00")
        # FIX: Only deduct what is actually in locked_balance (never go negative)
        actual_locked_deduct = min(locked, current_locked)
        wallet.locked_balance = current_locked - actual_locked_deduct

        # Release remainder back to balance
        actual_remainder = actual_locked_deduct - refund_portion
        if actual_remainder > 0:
            wallet.balance = (wallet.balance or Decimal("0.00")) + actual_remainder

        if refund_portion > 0:
            tx = WalletTransaction(
                amount=refund_portion,
                type="DEBIT",
                status="SUCCESS",
                order_id=dispute.order_id,
                description=f"Partial Dispute Clawback (Case #{str(dispute.id)[:8]})"
            )
            if wallet_type == "seller": tx.seller_wallet_id = wallet.id
            elif wallet_type == "transporter": tx.transporter_wallet_id = wallet.id
            elif wallet_type == "farmer": tx.farmer_wallet_id = wallet.id
            db.add(tx)

        if actual_remainder > 0:
            tx2 = WalletTransaction(
                amount=actual_remainder,
                type="CREDIT",
                status="SUCCESS",
                order_id=dispute.order_id,
                description=f"Dispute Remainder Released (Case #{str(dispute.id)[:8]})"
            )
            if wallet_type == "seller": tx2.seller_wallet_id = wallet.id
            elif wallet_type == "transporter": tx2.transporter_wallet_id = wallet.id
            elif wallet_type == "farmer": tx2.farmer_wallet_id = wallet.id
            db.add(tx2)

    if claimant_wallet:
        claimant_wallet.balance = (claimant_wallet.balance or Decimal("0.00")) + refund_portion
        tx = WalletTransaction(
            amount=refund_portion,
            type="CREDIT",
            status="SUCCESS",
            order_id=dispute.order_id,
            description=f"Partial Dispute Wallet Refund (Case #{str(dispute.id)[:8]})"
        )
        if claimant_wallet_type == "buyer": tx.buyer_wallet_id = claimant_wallet.id
        elif claimant_wallet_type == "farmer": tx.farmer_wallet_id = claimant_wallet.id
        elif claimant_wallet_type == "seller": tx.seller_wallet_id = claimant_wallet.id
        db.add(tx)

    dispute.refund_amount = refund_portion

    _log_audit(db, dispute, "CLAWBACK_EXECUTED",
        performed_by_id=admin_id,
        new_value={"refunded": str(refund_portion), "released": str(remainder)},
        ip_address=ip_address,
    )


# ─────────────────────────────────────────────────────────────
# COUNTER EVIDENCE
# ─────────────────────────────────────────────────────────────

def add_evidence(
    db: Session,
    dispute_id: UUID,
    submitted_by_id: int,
    role: str,       # "CLAIMANT" or "TARGET"
    file_url: str,
    file_type: str,  # "IMAGE", "VIDEO", "DOCUMENT", "AUDIO"
) -> DisputeEvidence:
    dispute = db.query(Dispute).filter(Dispute.id == dispute_id).first()
    if not dispute:
        raise ValueError("Dispute not found.")

    if dispute.status.startswith("RESOLVED") or dispute.status == "CLOSED":
        raise ValueError("Cannot upload evidence to a resolved or closed dispute.")

    evidence = DisputeEvidence(
        dispute_id   = dispute_id,
        submitted_by = submitted_by_id,
        role         = role,
        file_url     = file_url,
        file_type    = file_type,
    )
    db.add(evidence)

    # Move status to COUNTER_EVIDENCE_PENDING when target submits
    if role == "TARGET" and dispute.status == "OPEN":
        dispute.status = "COUNTER_EVIDENCE_PENDING"

    _log_audit(db, dispute, "EVIDENCE_UPLOADED",
        performed_by_id=submitted_by_id,
        new_value={"role": role, "file_type": file_type},
    )
    _post_system_message(db, dispute,
        f"{role.title()} submitted new {file_type.lower()} evidence."
    )

    db.commit()
    db.refresh(evidence)
    return evidence


# ─────────────────────────────────────────────────────────────
# SEND MESSAGE
# ─────────────────────────────────────────────────────────────

def send_message(
    db: Session,
    dispute_id: UUID,
    sender_id: int,
    message: str,
    is_admin: bool = False,
) -> DisputeMessage:
    dispute = db.query(Dispute).filter(Dispute.id == dispute_id).first()
    if not dispute:
        raise ValueError("Dispute not found.")

    if not is_admin and (dispute.status.startswith("RESOLVED") or dispute.status == "CLOSED"):
        raise ValueError("Cannot send messages to a resolved or closed dispute.")

    msg = DisputeMessage(
        dispute_id = dispute_id,
        sender_id  = sender_id,
        message    = message,
        is_admin   = is_admin,
        is_system  = False,
    )
    db.add(msg)
    _log_audit(db, dispute, "MESSAGE_SENT", performed_by_id=sender_id)
    db.commit()
    db.refresh(msg)
    return msg


# ─────────────────────────────────────────────────────────────
# ADMIN JUDGMENT
# ─────────────────────────────────────────────────────────────

def admin_resolve(
    db: Session,
    dispute_id: UUID,
    admin_id: int,
    resolution: str,       # "FULL_REFUND" | "PARTIAL_REFUND" | "REJECTED"
    admin_notes: str,
    refund_amount: Optional[Decimal] = None,
    penalty_amount: Decimal = Decimal("0.00"),
    ip_address: str = None,
) -> Dispute:
    """
    Admin makes the final judgment.
    admin_notes is MANDATORY — it is shown to both parties.
    """
    dispute = db.query(Dispute).filter(Dispute.id == dispute_id).first()
    if not dispute:
        raise ValueError("Dispute not found.")

    if not admin_notes or not admin_notes.strip():
        raise ValueError("Admin notes are mandatory before making a judgment.")

    old_status = dispute.status
    dispute.admin_notes = admin_notes
    dispute.resolved_at = datetime.now(timezone.utc)

    # Force Order Confirmation and Escrow Release if still DELIVERED
    order = db.query(Order).filter(Order.id == dispute.order_id).first()
    if order and order.status == "DELIVERED":
        order.status = "CONFIRMED"
        db.add(order)
        
        from app.models.delivery import Delivery
        delivery = db.query(Delivery).filter(Delivery.order_id == dispute.order_id).first()
        if delivery:
            # We use string to avoid needing DeliveryStatus enum import
            delivery.status = "CONFIRMED"
            db.add(delivery)
        
        # Flush to DB so wallet_service sees the CONFIRMED status
        db.flush()
        
        from app.services.wallet_service import wallet_service
        try:
            wallet_service.credit_wallet(db, order.id)
        except Exception as e:
            print(f"ERROR: Failed to release escrow funds during dispute resolution: {e}")

    if resolution == "FULL_REFUND":
        dispute.status     = "RESOLVED_REFUNDED"
        dispute.resolution = "FULL_REFUND"
        execute_clawback(db, dispute, dispute.locked_amount, admin_id, ip_address, penalty_amount)

    elif resolution == "PARTIAL_REFUND":
        if not refund_amount:
            raise ValueError("refund_amount is required for PARTIAL_REFUND.")
        dispute.status     = "RESOLVED_PARTIAL"
        dispute.resolution = "PARTIAL_REFUND"
        execute_partial_settlement(db, dispute, refund_amount, admin_id, ip_address)

    elif resolution == "REJECTED":
        dispute.status     = "RESOLVED_REJECTED"
        dispute.resolution = "REJECTED"
        release_frozen_funds(db, dispute, admin_id, ip_address)

    else:
        raise ValueError(f"Invalid resolution: {resolution}")

    _log_audit(db, dispute, "ADMIN_DECISION",
        performed_by_id=admin_id,
        old_value={"status": old_status},
        new_value={"status": dispute.status, "resolution": resolution, "notes": admin_notes},
        ip_address=ip_address,
    )
    _post_system_message(db, dispute,
        f"Admin decision: {resolution}. Reason: {admin_notes}"
    )

    from app.services.notification_service import notification_service
    
    # Notify Claimant
    try:
        notification_service.notify_user(
            db, 
            dispute.raised_by_id, 
            "DISPUTE_RESOLVED", 
            f"Your dispute for Order #{str(dispute.order_id)[:8]} has been resolved. Decision: {resolution.replace('_', ' ')}.",
            {"dispute_id": str(dispute.id), "resolution": resolution}
        )
    except Exception as e:
        print(f"Warning: Failed to send dispute notification to claimant: {e}")

    # Notify Target
    try:
        notification_service.notify_user(
            db, 
            dispute.against_user_id, 
            "DISPUTE_RESOLVED", 
            f"The dispute against you for Order #{str(dispute.order_id)[:8]} has been resolved. Decision: {resolution.replace('_', ' ')}.",
            {"dispute_id": str(dispute.id), "resolution": resolution}
        )
    except Exception as e:
        print(f"Warning: Failed to send dispute notification to target: {e}")

    db.commit()
    db.refresh(dispute)
    return dispute


# ─────────────────────────────────────────────────────────────
# ESCALATE
# ─────────────────────────────────────────────────────────────

def escalate_dispute(
    db: Session,
    dispute_id: UUID,
    admin_id: int,
    reason: str,
    ip_address: str = None,
) -> Dispute:
    dispute = db.query(Dispute).filter(Dispute.id == dispute_id).first()
    if not dispute:
        raise ValueError("Dispute not found.")

    old_tier = dispute.tier
    dispute.tier        = 2
    dispute.status      = "ESCALATED"
    dispute.sla_deadline = _calculate_sla_deadline(2)

    _log_audit(db, dispute, "ESCALATED",
        performed_by_id=admin_id,
        old_value={"tier": old_tier},
        new_value={"tier": 2, "reason": reason},
        ip_address=ip_address,
    )
    _post_system_message(db, dispute,
        f"Case escalated to Senior Admin. Reason: {reason}"
    )

    db.commit()
    db.refresh(dispute)
    return dispute


# ─────────────────────────────────────────────────────────────
# APPEAL
# ─────────────────────────────────────────────────────────────

def file_appeal(
    db: Session,
    dispute_id: UUID,
    user_id: int,
    reason: str,
    ip_address: str = None,
) -> Dispute:
    dispute = db.query(Dispute).filter(Dispute.id == dispute_id).first()
    if not dispute:
        raise ValueError("Dispute not found.")

    if dispute.status not in ["RESOLVED_REJECTED", "RESOLVED_PARTIAL"]:
        raise ValueError("Appeals can only be filed after a judgment has been made.")

    if dispute.appealed_at:
        raise ValueError("An appeal has already been filed for this dispute.")

    dispute.status      = "APPEAL"
    dispute.resolution  = "APPEAL_PENDING"
    dispute.tier        = 2
    dispute.appealed_at = datetime.now(timezone.utc)
    dispute.sla_deadline = _calculate_sla_deadline(2)

    _log_audit(db, dispute, "APPEAL_FILED",
        performed_by_id=user_id,
        new_value={"reason": reason},
        ip_address=ip_address,
    )
    _post_system_message(db, dispute,
        f"Appeal filed. Case sent to Senior Admin review."
    )

    db.commit()
    db.refresh(dispute)
    return dispute


# ─────────────────────────────────────────────────────────────
# QUERY HELPERS
# ─────────────────────────────────────────────────────────────

def get_dispute(db: Session, dispute_id: UUID) -> Optional[Dispute]:
    return db.query(Dispute).options(
        joinedload(Dispute.raised_by).selectinload(User.farmer_profile),
        joinedload(Dispute.raised_by).selectinload(User.seller_profile),
        joinedload(Dispute.raised_by).selectinload(User.buyer_profile),
        joinedload(Dispute.raised_by).selectinload(User.transporter_profile),
        joinedload(Dispute.against_user).selectinload(User.farmer_profile),
        joinedload(Dispute.against_user).selectinload(User.seller_profile),
        joinedload(Dispute.against_user).selectinload(User.buyer_profile),
        joinedload(Dispute.against_user).selectinload(User.transporter_profile),
        selectinload(Dispute.evidence),
        selectinload(Dispute.messages),
        selectinload(Dispute.audit_logs)
    ).filter(Dispute.id == dispute_id).first()


def get_my_disputes(db: Session, user_id: int, skip: int = 0, limit: int = 50) -> list:
    return db.query(Dispute).options(
        joinedload(Dispute.raised_by).selectinload(User.farmer_profile),
        joinedload(Dispute.raised_by).selectinload(User.seller_profile),
        joinedload(Dispute.raised_by).selectinload(User.buyer_profile),
        joinedload(Dispute.raised_by).selectinload(User.transporter_profile),
        joinedload(Dispute.against_user).selectinload(User.farmer_profile),
        joinedload(Dispute.against_user).selectinload(User.seller_profile),
        joinedload(Dispute.against_user).selectinload(User.buyer_profile),
        joinedload(Dispute.against_user).selectinload(User.transporter_profile),
        selectinload(Dispute.evidence),
        selectinload(Dispute.messages),
        selectinload(Dispute.audit_logs)
    ).filter(
        (Dispute.raised_by_id == user_id) | (Dispute.against_user_id == user_id)
    ).order_by(Dispute.created_at.desc()).offset(skip).limit(limit).all()


def get_all_disputes_admin(
    db: Session,
    status: Optional[str] = None,
    severity: Optional[str] = None,
    tier: Optional[int] = None,
    skip: int = 0,
    limit: int = 50,
) -> list:
    q = db.query(Dispute).options(
        joinedload(Dispute.raised_by).selectinload(User.farmer_profile),
        joinedload(Dispute.raised_by).selectinload(User.seller_profile),
        joinedload(Dispute.raised_by).selectinload(User.buyer_profile),
        joinedload(Dispute.raised_by).selectinload(User.transporter_profile),
        joinedload(Dispute.against_user).selectinload(User.farmer_profile),
        joinedload(Dispute.against_user).selectinload(User.seller_profile),
        joinedload(Dispute.against_user).selectinload(User.buyer_profile),
        joinedload(Dispute.against_user).selectinload(User.transporter_profile),
        joinedload(Dispute.order).joinedload(Order.listing),
        selectinload(Dispute.evidence),
        selectinload(Dispute.messages),
        selectinload(Dispute.audit_logs)
    )
    if status:
        q = q.filter(Dispute.status == status)
    if severity:
        q = q.filter(Dispute.severity == severity)
    if tier:
        q = q.filter(Dispute.tier == tier)
    return q.order_by(Dispute.sla_deadline.asc()).offset(skip).limit(limit).all()


def get_dispute_stats(db: Session) -> dict:
    total_open      = db.query(Dispute).filter(Dispute.status == "OPEN").count()
    total_review    = db.query(Dispute).filter(Dispute.status == "UNDER_REVIEW").count()
    resolved_today  = db.query(Dispute).filter(
        Dispute.resolved_at >= datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    ).count()
    sla_breached    = db.query(Dispute).filter(
        Dispute.sla_deadline < datetime.now(timezone.utc),
        Dispute.status.in_(["OPEN", "UNDER_REVIEW", "COUNTER_EVIDENCE_PENDING", "ESCALATED"])
    ).count()
    appeal_count    = db.query(Dispute).filter(Dispute.status == "APPEAL").count()
    total_refunded  = db.query(sqlfunc.sum(Dispute.refund_amount)).filter(
        Dispute.status.in_(["RESOLVED_REFUNDED", "RESOLVED_PARTIAL"])
    ).scalar() or 0

    return {
        "total_open":      total_open,
        "under_review":    total_review,
        "resolved_today":  resolved_today,
        "sla_breached":    sla_breached,
        "appeals_pending": appeal_count,
        "total_refunded":  float(total_refunded),
    }
