from sqlalchemy.orm import Session
from uuid import UUID
from decimal import Decimal
from typing import Optional
from datetime import datetime, timezone

from app.models.wallet import (
    FarmerWallet, SellerWallet, BuyerWallet, PlatformWallet, TransporterWallet,
    WalletTransaction, TransactionType, TransactionStatus
)
from app.models.seller import Seller
from app.models.order import Order
from app.models.farmer import Farmer
from app.models.buyer import Buyer
from app.models.user import User as UserModel
from app.models.commission_fee import CommissionFee
from app.models.setting import AppSetting
from app.models.bid import Bid
from app.models.delivery import Delivery
from app.models.transporter import TransporterProfile
from app.config.settings import settings
import logging

logger = logging.getLogger(__name__)

class WalletService:
    def get_wallet(self, db: Session, farmer_id: UUID) -> Optional[FarmerWallet]:
        return db.query(FarmerWallet).filter(FarmerWallet.farmer_id == farmer_id).first()

    def get_buyer_wallet(self, db: Session, buyer_id: UUID) -> Optional[BuyerWallet]:
        return db.query(BuyerWallet).filter(BuyerWallet.buyer_id == buyer_id).first()

    def get_seller_wallet(self, db: Session, seller_id: UUID) -> Optional[SellerWallet]:
        return db.query(SellerWallet).filter(SellerWallet.seller_id == seller_id).first()

    def get_transporter_wallet(self, db: Session, transporter_id: UUID) -> Optional[TransporterWallet]:
        return db.query(TransporterWallet).filter(TransporterWallet.transporter_id == transporter_id).first()

    def _log_transaction(self, db: Session, tx: WalletTransaction):
        try:
            name = "System Platform"
            role = "System"
            
            if tx.farmer_wallet_id:
                wallet = db.query(FarmerWallet).filter(FarmerWallet.id == tx.farmer_wallet_id).first()
                if wallet and wallet.farmer: 
                    name = f"{wallet.farmer.first_name} {wallet.farmer.last_name}".strip()
                    role = "Farmer"
            elif tx.seller_wallet_id:
                wallet = db.query(SellerWallet).filter(SellerWallet.id == tx.seller_wallet_id).first()
                if wallet and wallet.seller:
                    name = f"{wallet.seller.first_name} {wallet.seller.last_name}".strip()
                    role = "Seller"
            elif tx.buyer_wallet_id:
                wallet = db.query(BuyerWallet).filter(BuyerWallet.id == tx.buyer_wallet_id).first()
                if wallet and wallet.buyer:
                    name = f"{wallet.buyer.first_name} {wallet.buyer.last_name}".strip()
                    role = "Buyer"
            elif tx.transporter_wallet_id:
                wallet = db.query(TransporterWallet).filter(TransporterWallet.id == tx.transporter_wallet_id).first()
                if wallet and wallet.transporter:
                    name = f"{wallet.transporter.first_name} {wallet.transporter.last_name}".strip()
                    role = "Transporter"
            
            symbol = "🟢" if tx.type == TransactionType.CREDIT.value else "🔴"
            action = "received" if tx.type == TransactionType.CREDIT.value else "withdrew"
            
            border = "=" * 60
            log_msg = (
                f"\n{border}\n"
                f"{symbol} WALLET TRANSACTION DETECTED\n"
                f"User: {name} ({role})\n"
                f"Action: {name} {action} amount of ₹{tx.amount}\n"
                f"Description: {tx.description}\n"
                f"Status: {tx.status}\n"
                f"{border}\n"
            )
            logger.info(log_msg)
        except Exception as e:
            logger.error(f"Failed to generate wallet transaction log: {str(e)}")

    def credit_wallet(self, db: Session, order_id: UUID):
        """
        Credits Farmer, Transporter, and Platform wallets after an order is DELIVERED.
        Settlement Split:
        → Farmer: (Product Price) - (Commission %)
        → Transporter: (Shipping Fee) - (Admin Margin %)
        → Platform: All Commissions
        """
        order = db.query(Order).filter(Order.id == order_id).first()
        if not order:
            logger.error(f"Order {order_id} not found for wallet credit")
            return

        if order.status not in ["DELIVERED", "CONFIRMED"]:
            logger.warning(f"Attempted to credit wallet for non-delivered/non-confirmed order {order_id} (status: {order.status})")
            return

        # Check if already credited (Order settlement happens once)
        existing_tx = db.query(WalletTransaction).filter(
            WalletTransaction.order_id == order_id,
            WalletTransaction.type == TransactionType.CREDIT.value
        ).first()
        if existing_tx:
            logger.info(f"Wallet already credited for order {order_id}")
            return

        listing = order.listing
        
        # ── PART 1: SELLER SETTLEMENT ──
        commission_pct = listing.commission_percent
        if commission_pct is None:
            comm_setting = db.query(AppSetting).filter(AppSetting.key == "commission_fee_percent").first()
            commission_pct = Decimal(comm_setting.value) if comm_setting else Decimal("0")
        farmer_share = order.total_price * (Decimal("1") - (commission_pct / Decimal("100.0")))
        seller_commission = order.total_price - farmer_share
        
        # ── PART 2: TRANSPORTER SETTLEMENT ──
        transporter_share = Decimal("0.00")
        transporter_commission = Decimal("0.00")
        delivery_fee = order.delivery_fee or Decimal("0.00")
        
        delivery = db.query(Delivery).filter(Delivery.order_id == order_id).first()
        if delivery and delivery.transporter_id:
            # Fetch Dynamic Transporter Commission (0-10%)
            t_comm_setting = db.query(AppSetting).filter(AppSetting.key == "transporter_commission_percent").first()
            t_comm_pct = Decimal(t_comm_setting.value) if t_comm_setting else Decimal("5.0")
            
            transporter_commission = delivery_fee * (t_comm_pct / Decimal("100.0"))
            transporter_share = delivery_fee - transporter_commission
            logger.debug(f"Transporter Settlement - Total: {delivery_fee}, Earned: {transporter_share} (Comm: {t_comm_pct}%)")

        # ── PART 3: CREDIT WALLETS ──
        # 1. Platform Wallet
        platform_wallet = db.query(PlatformWallet).first()
        if not platform_wallet:
            platform_wallet = PlatformWallet(balance=Decimal("0.00"))
            db.add(platform_wallet)
            db.flush()

        order_platform_fee = order.platform_fee or Decimal("0.00")
        order_platform_gst = order.platform_gst or Decimal("0.00")
        order_logistics_gst = order.logistics_gst or Decimal("0.00")

        total_margins = seller_commission + transporter_commission
        total_taxes_fees = order_platform_fee + order_platform_gst + order_logistics_gst
        total_platform_share = total_margins + total_taxes_fees

        platform_wallet.balance += total_platform_share
        platform_wallet.total_commissions += total_margins
        platform_wallet.total_platform_fees += order_platform_fee
        platform_wallet.total_platform_gst += order_platform_gst
        platform_wallet.total_logistics_gst += order_logistics_gst

        p_tx = WalletTransaction(
            platform_wallet_id=platform_wallet.id,
            amount=total_platform_share,
            type=TransactionType.CREDIT.value,
            status=TransactionStatus.SUCCESS.value,
            order_id=order_id,
            description=f"Platform margins for Order #{str(order_id)[:8].upper()} (Seller: {commission_pct}%, Trans: {t_comm_pct if 't_comm_pct' in locals() else 'N/A'}%)"
        )
        db.add(p_tx)

        # 2. Farmer/Seller Wallet
        seller_user_id = listing.seller_user_id
        user = db.query(UserModel).filter(UserModel.id == seller_user_id).first()
        seller_wallet = None
        if user.farmer_profile:
            seller_wallet = self.get_wallet(db, user.farmer_profile.farmer_id)
            if not seller_wallet:
                seller_wallet = FarmerWallet(farmer_id=user.farmer_profile.farmer_id)
                db.add(seller_wallet)
                db.flush()
        elif user.seller_profile:
            seller_wallet = self.get_seller_wallet(db, user.seller_profile.seller_id)
            if not seller_wallet:
                seller_wallet = SellerWallet(seller_id=user.seller_profile.seller_id)
                db.add(seller_wallet)
                db.flush()

        if seller_wallet:
            s_tx = WalletTransaction(
                amount=farmer_share,
                type=TransactionType.CREDIT.value,
                status=TransactionStatus.SUCCESS.value,
                order_id=order_id,
                description=f"Escrow Held for Order #{str(order_id)[:8].upper()} (Product Share)"
            )
            if user.farmer_profile:
                s_tx.farmer_wallet_id = seller_wallet.id
            else:
                s_tx.seller_wallet_id = seller_wallet.id
            db.add(s_tx)
            seller_wallet.locked_balance += farmer_share
            seller_wallet.total_earned += farmer_share

            # Insert CommissionFee record
            if seller_commission > 0:
                existing_comm = db.query(CommissionFee).filter(CommissionFee.order_id == order_id).first()
                if not existing_comm:
                    comm_fee = CommissionFee(
                        listing_id=listing.id,
                        order_id=order_id,
                        seller_user_id=seller_user_id,
                        amount=seller_commission
                    )
                    db.add(comm_fee)

        # 3. Transporter Wallet
        if delivery and delivery.transporter_id:
            t_wallet = self.get_transporter_wallet(db, delivery.transporter_id)
            if not t_wallet:
                t_wallet = TransporterWallet(transporter_id=delivery.transporter_id)
                db.add(t_wallet)
                db.flush()
            
            t_tx = WalletTransaction(
                transporter_wallet_id=t_wallet.id,
                amount=transporter_share,
                type=TransactionType.CREDIT.value,
                status=TransactionStatus.SUCCESS.value,
                order_id=order_id,
                description=f"Escrow Held for Delivery of Order #{str(order_id)[:8].upper()}"
            )
            db.add(t_tx)
            t_wallet.locked_balance += transporter_share
            t_wallet.total_earned += transporter_share

        db.commit()

        db.commit()
        
        # Payout (Disabled - user requested wallet-only accumulation)
        # profile = user.farmer_profile or user.seller_profile
        # if profile and profile.payout_enabled:
        #     if user.farmer_profile:
        #         self.initiate_payout(db, user.farmer_profile.farmer_id)
        #     else:
        #         self.initiate_seller_payout(db, user.seller_profile.seller_id)

    def release_escrow_funds(self, db: Session, order_id: UUID) -> bool:
        """
        Releases funds from locked_balance to balance for a specific order.
        Called by the automated sweeper when the dispute window expires.
        """
        order = db.query(Order).filter(Order.id == order_id).first()
        if not order:
            return False

        # Find the original Escrow Held transactions for this order
        escrow_txs = db.query(WalletTransaction).filter(
            WalletTransaction.order_id == order_id,
            WalletTransaction.description.like("Escrow Held%")
        ).all()

        if not escrow_txs:
            return False

        released = False
        for tx in escrow_txs:
            if tx.farmer_wallet_id:
                wallet = db.query(FarmerWallet).filter(FarmerWallet.id == tx.farmer_wallet_id).first()
            elif tx.seller_wallet_id:
                wallet = db.query(SellerWallet).filter(SellerWallet.id == tx.seller_wallet_id).first()
            elif tx.transporter_wallet_id:
                wallet = db.query(TransporterWallet).filter(TransporterWallet.id == tx.transporter_wallet_id).first()
            else:
                continue

            if not wallet:
                continue

            # Prevent double-release by checking existing release tx
            existing_release = db.query(WalletTransaction).filter(
                WalletTransaction.order_id == order_id,
                WalletTransaction.description.like("Escrow Released%"),
                (WalletTransaction.farmer_wallet_id == wallet.id) | 
                (WalletTransaction.seller_wallet_id == wallet.id) |
                (WalletTransaction.transporter_wallet_id == wallet.id)
            ).first()

            if existing_release:
                continue

            # Release the funds — cap to actual locked_balance to never go negative
            current_locked = wallet.locked_balance or Decimal("0.00")
            release_amount = min(tx.amount, current_locked)
            if release_amount <= 0:
                logger.warning(f"No locked_balance to release for order {order_id} (locked={current_locked}, escrow={tx.amount})")
                continue

            wallet.locked_balance = current_locked - release_amount
            wallet.balance = (wallet.balance or Decimal("0.00")) + release_amount
                
            # Record the release
            desc = f"Escrow Released for Order #{str(order_id)[:8].upper()} (Product Share)"
            if tx.transporter_wallet_id:
                desc = f"Escrow Released for Delivery of Order #{str(order_id)[:8].upper()}"

            release_tx = WalletTransaction(
                amount=release_amount,
                type=TransactionType.CREDIT.value,
                status=TransactionStatus.SUCCESS.value,
                order_id=order_id,
                description=desc,
                farmer_wallet_id=tx.farmer_wallet_id,
                seller_wallet_id=tx.seller_wallet_id,
                transporter_wallet_id=tx.transporter_wallet_id
            )
            db.add(release_tx)
            released = True

        if released:
            db.commit()
            return True
        return False

    def release_stranded_dispute_escrow(self, db: Session) -> int:
        """
        Sweeper: Finds all resolved disputes where locked_balance is still > 0
        (stranded due to partial/full clawback not properly decrementing locked_balance),
        and releases only the TRUE remaining locked amount back to available balance.

        KEY LOGIC: We subtract any amounts already credited via 'Dispute Remainder Released'
        or 'Dispute Escrow Unlocked' transactions to avoid double-crediting.
        Returns the number of wallets fixed.
        """
        from app.models.dispute import Dispute
        from decimal import Decimal
        from sqlalchemy import func as sqlfunc

        # Find all resolved disputes
        resolved_disputes = db.query(Dispute).filter(
            Dispute.status.in_(["RESOLVED_REFUNDED", "RESOLVED_REJECTED", "RESOLVED_PARTIAL", "CLOSED"])
        ).all()

        fixed_count = 0
        for dispute in resolved_disputes:
            escrow_txs = db.query(WalletTransaction).filter(
                WalletTransaction.order_id == dispute.order_id,
                WalletTransaction.description.like("Escrow Held%")
            ).all()

            for tx in escrow_txs:
                if tx.farmer_wallet_id:
                    wallet = db.query(FarmerWallet).filter(FarmerWallet.id == tx.farmer_wallet_id).first()
                    wallet_type = "farmer"
                elif tx.seller_wallet_id:
                    wallet = db.query(SellerWallet).filter(SellerWallet.id == tx.seller_wallet_id).first()
                    wallet_type = "seller"
                elif tx.transporter_wallet_id:
                    wallet = db.query(TransporterWallet).filter(TransporterWallet.id == tx.transporter_wallet_id).first()
                    wallet_type = "transporter"
                else:
                    continue

                if not wallet:
                    continue

                current_locked = wallet.locked_balance or Decimal("0.00")
                if current_locked <= 0:
                    continue  # No stranded funds

                # Check that we haven't already done a stranded release for this dispute
                existing_stranded_release = db.query(WalletTransaction).filter(
                    WalletTransaction.order_id == dispute.order_id,
                    WalletTransaction.description.like("Dispute Escrow Unlocked%"),
                    (WalletTransaction.farmer_wallet_id == wallet.id) |
                    (WalletTransaction.seller_wallet_id == wallet.id) |
                    (WalletTransaction.transporter_wallet_id == wallet.id)
                ).first()
                if existing_stranded_release:
                    continue

                # ── CALCULATE NET RELEASE AMOUNT ──────────────────────────────────────
                # The dispute resolution already credited the "remainder" to balance via
                # 'Dispute Remainder Released' transactions. We must NOT re-credit that.
                # We only release what's actually stranded (i.e., the difference between
                # what's in locked_balance and what was already credited as remainder).
                already_credited = db.query(
                    sqlfunc.coalesce(sqlfunc.sum(WalletTransaction.amount), Decimal("0.00"))
                ).filter(
                    WalletTransaction.order_id == dispute.order_id,
                    WalletTransaction.type == TransactionType.CREDIT.value,
                    WalletTransaction.description.like("Dispute Remainder Released%"),
                    (WalletTransaction.farmer_wallet_id == wallet.id) |
                    (WalletTransaction.seller_wallet_id == wallet.id) |
                    (WalletTransaction.transporter_wallet_id == wallet.id)
                ).scalar() or Decimal("0.00")

                # Correct release = locked_balance - already_credited_remainder
                # (but never negative)
                net_release = max(current_locked - already_credited, Decimal("0.00"))

                if net_release <= 0:
                    # The locked_balance is already accounted for via credited remainder
                    # Just zero out the locked_balance (it was stranded at a stale value)
                    wallet.locked_balance = Decimal("0.00")
                    logger.info(f"Zeroing stale locked_balance={current_locked} for {wallet_type} wallet "
                          f"(dispute {str(dispute.id)[:8]}): remainder already credited={already_credited}")
                    fixed_count += 1
                    continue

                # Release only the net stranded amount to available balance
                logger.info(f"Releasing net stranded={net_release} for {wallet_type} wallet "
                      f"(dispute {str(dispute.id)[:8]}, locked={current_locked}, already_credited={already_credited})")
                wallet.locked_balance = Decimal("0.00")
                wallet.balance = (wallet.balance or Decimal("0.00")) + net_release

                release_tx = WalletTransaction(
                    amount=net_release,
                    type=TransactionType.CREDIT.value,
                    status=TransactionStatus.SUCCESS.value,
                    order_id=dispute.order_id,
                    description=f"Dispute Escrow Unlocked — Dispute #{str(dispute.id)[:8]} Resolved",
                    farmer_wallet_id=tx.farmer_wallet_id,
                    seller_wallet_id=tx.seller_wallet_id,
                    transporter_wallet_id=tx.transporter_wallet_id
                )
                db.add(release_tx)
                fixed_count += 1

        if fixed_count > 0:
            db.commit()
        return fixed_count


    def reward_buyer_participation(self, db: Session, listing_id: UUID):
        """
        Rewards all participating buyers (bid count >= 1) after an auction ends/expires.
        Called from check_auction_expiry in market.py.
        """
        listing = db.query(Order).filter(Order.listing_id == listing_id).first() # Fallback to listing lookup
        # Better: get listing directly
        from app.models.listing import Listing
        listing = db.query(Listing).filter(Listing.id == listing_id).first()
        if not listing: return

        # Get per-listing participation fee percent, fallback to global
        fee_percent = listing.participation_fee_percent
        if fee_percent is None:
            fee_setting = db.query(AppSetting).filter(AppSetting.key == "auction_participation_fee_percent").first()
            fee_percent = Decimal(fee_setting.value) if fee_setting else Decimal("0.0")

        if fee_percent >= 0:
            return # No reward for positive or zero fee

        # Calculate reward amount per buyer
        reward_amount = abs(listing.base_price * fee_percent / Decimal("100.0"))
        
        # Get all unique bidders who placed at least one bid
        from app.models.participation_fee import ParticipationFee
        bidders = db.query(ParticipationFee).filter(
            ParticipationFee.listing_id == listing_id,
            ParticipationFee.amount < 0, # Reward mode
            ParticipationFee.status == "PAID",
            ParticipationFee.reward_credited == False
        ).all()
        
        for fee_record in bidders:
            bidder_user_id = fee_record.buyer_id
            
            # Check if they actually placed a bid (Point 6 rule)
            from app.models.bid import Bid
            bid_count = db.query(Bid).filter(Bid.listing_id == listing_id, Bid.bidder_id == bidder_user_id).count()
            if bid_count < 1:
                logger.info(f"Buyer {bidder_user_id} did not bid, skipping reward.")
                continue

            reward_amount = abs(fee_record.amount)
            # Get buyer profile
            buyer = db.query(Buyer).filter(Buyer.user_id == bidder_user_id).first()
            if not buyer: continue

            # Security: Daily Limit Check
            now = datetime.now()
            if buyer.last_reward_date and buyer.last_reward_date.date() == now.date():
                if buyer.current_day_reward + reward_amount > Decimal("500.00"): # Example limit: ₹500/day
                    logger.warning(f"Buyer {bidder_user_id} reached daily reward limit.")
                    continue
                buyer.current_day_reward += reward_amount
            else:
                buyer.last_reward_date = now
                buyer.current_day_reward = reward_amount

            # Get or create buyer wallet
            wallet = self.get_buyer_wallet(db, buyer.buyer_id)
            if not wallet:
                wallet = BuyerWallet(buyer_id=buyer.buyer_id, balance=Decimal("0.00"), withdrawable=False)
                db.add(wallet)
                db.flush()

            # --- NEW FIX: Actually credit the wallet! ---
            wallet.balance += reward_amount
            
            # Also record the transaction so it's visible in the UI
            transaction = WalletTransaction(
                buyer_wallet_id=wallet.id,
                amount=reward_amount,
                type=TransactionType.CREDIT.value,
                status=TransactionStatus.SUCCESS.value,
                description=f"Participation Reward for Auction: {listing.title[:20]}..."
            )
            db.add(transaction)

            # Mark as credited
            fee_record.reward_credited = True
            
        db.commit()

    def credit_buyer_participation_reward(self, db: Session, buyer_id: UUID, listing_id: UUID, amount: Decimal) -> bool:
        """
        Credits a single buyer for participating in a specific auction (reward mode).
        """
        buyer = db.query(Buyer).filter(Buyer.buyer_id == buyer_id).first()
        if not buyer: return False

        # Get listing title for description
        from app.models.listing import Listing
        listing = db.query(Listing).filter(Listing.id == listing_id).first()
        listing_title = listing.title[:20] if listing else "Auction"

        # Security: Daily Limit Check
        now = datetime.now()
        if buyer.last_reward_date and buyer.last_reward_date.date() == now.date():
            if buyer.current_day_reward + amount > Decimal("500.00"):
                logger.warning(f"Buyer {buyer_id} reached daily reward limit.")
                return False
            buyer.current_day_reward += amount
        else:
            buyer.last_reward_date = now
            buyer.current_day_reward = amount

        # Get or create buyer wallet
        wallet = self.get_buyer_wallet(db, buyer_id)
        if not wallet:
            wallet = BuyerWallet(buyer_id=buyer_id, balance=Decimal("0.00"), withdrawable=False)
            db.add(wallet)
            db.flush()

        # Credit wallet
        wallet.balance += amount
        
        # Record transaction
        transaction = WalletTransaction(
            buyer_wallet_id=wallet.id,
            amount=amount,
            type=TransactionType.CREDIT.value,
            status=TransactionStatus.SUCCESS.value,
            description=f"Participation Reward for Auction: {listing_title}..."
        )
        db.add(transaction)
        db.commit()
        return True

    def debit_buyer_wallet(self, db: Session, buyer_id: UUID, amount: Decimal, description: str) -> bool:
        """
        Debits the buyer's wallet for participation fees.
        """
        wallet = self.get_buyer_wallet(db, buyer_id)
        if not wallet or wallet.balance < amount:
            return False

        wallet.balance -= amount
        transaction = WalletTransaction(
            buyer_wallet_id=wallet.id,
            amount=amount,
            type=TransactionType.DEBIT.value,
            status=TransactionStatus.SUCCESS.value,
            description=description
        )
        db.add(transaction)
        db.commit()
        return True

    def initiate_payout(self, db: Session, farmer_id: UUID):
        """
        Initiates a withdrawal from the wallet to the farmer's bank account via Razorpay.
        """
        wallet = self.get_wallet(db, farmer_id)
        if not wallet or wallet.balance <= 0:
            return

        # Double check bank verification
        farmer = db.query(Farmer).filter(Farmer.farmer_id == farmer_id).first()
        if not farmer or not farmer.bank_verified:
            raise ValueError(f"Payout attempted for non-bank-verified farmer {farmer_id}")

        amount_to_payout = wallet.balance
        
        # Create Transaction record as PENDING
        transaction = WalletTransaction(
            farmer_wallet_id=wallet.id,
            amount=amount_to_payout,
            type=TransactionType.DEBIT.value,
            status=TransactionStatus.PENDING.value,
            description="Bank Payout via Razorpay"
        )
        db.add(transaction)
        db.flush()

        # Update Wallet
        wallet.balance -= amount_to_payout
        wallet.total_withdrawn += amount_to_payout
        
        db.commit()
        logger.info(f"Initiated payout of Rs.{amount_to_payout} for farmer {farmer_id}")
        
        # For now, mark as SUCCESS (Simulated)
        transaction.status = TransactionStatus.SUCCESS.value
        db.commit()

    def initiate_seller_payout(self, db: Session, seller_id: UUID):
        """
        Initiates a withdrawal from the wallet to the seller's bank account via Razorpay.
        """
        wallet = self.get_seller_wallet(db, seller_id)
        if not wallet or wallet.balance <= 0:
            return

        # Double check bank verification
        seller = db.query(Seller).filter(Seller.seller_id == seller_id).first()
        if not seller or not seller.bank_verified:
            raise ValueError(f"Payout attempted for non-bank-verified seller {seller_id}")

        amount_to_payout = wallet.balance
        
        # Create Transaction record as PENDING
        transaction = WalletTransaction(
            seller_wallet_id=wallet.id,
            amount=amount_to_payout,
            type=TransactionType.DEBIT.value,
            status=TransactionStatus.PENDING.value,
            description="Bank Payout via Razorpay"
        )
        db.add(transaction)
        db.flush()

        # Update Wallet
        wallet.balance -= amount_to_payout
        wallet.total_withdrawn += amount_to_payout
        
        db.commit()
        logger.info(f"Initiated payout of Rs.{amount_to_payout} for seller {seller_id}")
        
        # For now, mark as SUCCESS (Simulated)
        transaction.status = TransactionStatus.SUCCESS.value
        db.commit()

    def initiate_transporter_payout(self, db: Session, transporter_id: int):
        """
        Initiates a withdrawal from the wallet to the transporter's bank account via Razorpay.
        """
        wallet = self.get_transporter_wallet(db, transporter_id)
        if not wallet or wallet.balance <= 0:
            return

        # Double check bank verification
        transporter = db.query(TransporterProfile).filter(TransporterProfile.id == transporter_id).first()
        if not transporter or not transporter.bank_verified:
            logger.error(f"Payout attempted for non-bank-verified transporter {transporter_id}")
            return

        amount_to_payout = wallet.balance
        
        # Create Transaction record as PENDING
        transaction = WalletTransaction(
            transporter_wallet_id=wallet.id,
            amount=amount_to_payout,
            type=TransactionType.DEBIT.value,
            status=TransactionStatus.PENDING.value,
            description="Bank Payout via Razorpay"
        )
        db.add(transaction)
        db.flush()

        # Update Wallet
        wallet.balance -= amount_to_payout
        wallet.total_withdrawn += amount_to_payout
        
        db.commit()
        logger.info(f"Initiated payout of Rs.{amount_to_payout} for transporter {transporter_id}")
        
        # For now, mark as SUCCESS (Simulated)
        transaction.status = TransactionStatus.SUCCESS.value
        db.commit()

    def initiate_buyer_payout(self, db: Session, buyer_id: UUID):
        """
        Initiates a withdrawal from the buyer's wallet to their bank account.
        """
        from app.models.buyer import Buyer
        wallet = self.get_buyer_wallet(db, buyer_id)
        if not wallet or wallet.balance <= 0:
            return

        # Double check bank verification
        buyer = db.query(Buyer).filter(Buyer.buyer_id == buyer_id).first()
        if not buyer or not buyer.bank_verified:
            raise ValueError(f"Payout attempted for non-bank-verified buyer {buyer_id}")

        amount_to_payout = wallet.balance
        
        # Create Transaction record as PENDING
        transaction = WalletTransaction(
            buyer_wallet_id=wallet.id,
            amount=amount_to_payout,
            type=TransactionType.DEBIT.value,
            status=TransactionStatus.PENDING.value,
            description="Bank Payout via Razorpay"
        )
        db.add(transaction)
        db.flush()

        # Update Wallet
        wallet.balance -= amount_to_payout
        
        # BuyerWallet doesn't have total_withdrawn right now
        
        db.commit()
        logger.info(f"Initiated payout of Rs.{amount_to_payout} for buyer {buyer_id}")
        
        # For now, mark as SUCCESS (Simulated)
        transaction.status = TransactionStatus.SUCCESS.value
        db.commit()

    def recalculate_wallet_balance(self, db: Session, farmer_id: UUID) -> dict:
        """
        Recalculates the FarmerWallet balance from the actual transaction history.
        
        balance = SUM(CREDIT transactions) - SUM(DEBIT transactions)
        But also respects locked_balance (which is already tracked separately).
        
        Real available balance = total CREDIT releases to balance - total DEBITS
        i.e., = sum of 'Escrow Released%' + 'Dispute%' credits - sum of DEBIT transactions
        
        The simpler formula: balance = total_earned - total_withdrawn - locked_balance
        (since total_earned = all credits ever, total_withdrawn = all debits ever, locked_balance = held)
        """
        from decimal import Decimal

        wallet = self.get_wallet(db, farmer_id)
        if not wallet:
            return {"error": "Wallet not found"}

        # Recompute from transaction history
        all_txs = db.query(WalletTransaction).filter(
            WalletTransaction.farmer_wallet_id == wallet.id
        ).all()

        total_credits = sum(tx.amount for tx in all_txs if tx.type == TransactionType.CREDIT.value and tx.status == TransactionStatus.SUCCESS.value)
        total_debits = sum(tx.amount for tx in all_txs if tx.type == TransactionType.DEBIT.value and tx.status == TransactionStatus.SUCCESS.value)

        # Recompute locked_balance from unconfirmed escrow held transactions
        escrow_held = sum(
            tx.amount for tx in all_txs
            if tx.type == TransactionType.CREDIT.value
            and tx.status == TransactionStatus.SUCCESS.value
            and tx.description and tx.description.startswith("Escrow Held")
        )
        escrow_released = sum(
            tx.amount for tx in all_txs
            if tx.type == TransactionType.CREDIT.value
            and tx.status == TransactionStatus.SUCCESS.value
            and tx.description and (
                tx.description.startswith("Escrow Released") or
                tx.description.startswith("Dispute Remainder Released") or
                tx.description.startswith("Dispute Escrow Unlocked")
            )
        )

        correct_locked = max(escrow_held - escrow_released, Decimal("0.00"))
        correct_balance = max(total_credits - total_debits - correct_locked, Decimal("0.00"))

        old_balance = wallet.balance or Decimal("0.00")
        old_locked = wallet.locked_balance or Decimal("0.00")
        old_earned = wallet.total_earned or Decimal("0.00")
        old_withdrawn = wallet.total_withdrawn or Decimal("0.00")

        # Recompute total_earned and total_withdrawn from the actual debit transactions
        correct_earned = total_credits
        correct_withdrawn = total_debits

        # Apply corrections
        wallet.balance = correct_balance
        wallet.locked_balance = correct_locked
        wallet.total_earned = correct_earned
        wallet.total_withdrawn = correct_withdrawn
        db.commit()
        db.refresh(wallet)

        return {
            "status": "repaired",
            "before": {
                "balance": float(old_balance),
                "locked_balance": float(old_locked),
                "total_earned": float(old_earned),
                "total_withdrawn": float(old_withdrawn),
            },
            "after": {
                "balance": float(wallet.balance),
                "locked_balance": float(wallet.locked_balance),
                "total_earned": float(wallet.total_earned),
                "total_withdrawn": float(wallet.total_withdrawn),
            }
        }

    def execute_loss_compensation(self, db: Session, loss_review, approved_amount: Decimal, admin_id: int):
        """
        Executes an approved Loss Review compensation.
        Debits the Platform Wallet and Credits the Transporter Wallet directly.
        """
        from app.models.wallet import PlatformWallet, TransporterWallet, WalletTransaction, TransactionType, TransactionStatus
        
        # 1. Platform Wallet Debit
        platform_wallet = db.query(PlatformWallet).first()
        if not platform_wallet:
            platform_wallet = PlatformWallet(balance=Decimal("0.00"))
            db.add(platform_wallet)
            db.flush()

        platform_wallet.balance -= approved_amount
        p_tx = WalletTransaction(
            platform_wallet_id=platform_wallet.id,
            amount=approved_amount,
            type=TransactionType.DEBIT.value,
            status=TransactionStatus.SUCCESS.value,
            description=f"Loss Compensation Approved (Review #{str(loss_review.id)[:8].upper()}) by Admin #{admin_id}"
        )
        db.add(p_tx)

        # 2. Transporter Wallet Credit
        from app.models.transporter import TransporterProfile
        profile = db.query(TransporterProfile).filter(TransporterProfile.user_id == loss_review.transporter_user_id).first()
        if not profile:
            raise ValueError("Transporter profile not found for compensation.")
            
        t_wallet = self.get_transporter_wallet(db, profile.id)
        if not t_wallet:
            t_wallet = TransporterWallet(transporter_id=profile.id)
            db.add(t_wallet)
            db.flush()

        t_wallet.balance = (t_wallet.balance or Decimal("0.00")) + approved_amount
        t_wallet.total_earned = (t_wallet.total_earned or Decimal("0.00")) + approved_amount

        t_tx = WalletTransaction(
            transporter_wallet_id=t_wallet.id,
            amount=approved_amount,
            type=TransactionType.CREDIT.value,
            status=TransactionStatus.SUCCESS.value,
            description=f"Loss Compensation Received (Review #{str(loss_review.id)[:8].upper()}) for Dispute #{str(loss_review.dispute_id)[:8].upper()}"
        )
        db.add(t_tx)
        db.flush()

        # Link compensation tx to the loss review
        loss_review.compensation_transaction_id = t_tx.id
        db.commit()

wallet_service = WalletService()


from sqlalchemy import event

@event.listens_for(WalletTransaction, 'after_insert')
def transaction_after_insert(mapper, connection, target: WalletTransaction):
    from sqlalchemy.orm import Session
    # Create a read-only local session bound to the connection
    # so we can query related names without interfering with the flush
    db = Session(bind=connection)
    try:
        wallet_service._log_transaction(db, target)
    except Exception as e:
        logger.error(f"Error in transaction logging hook: {e}")
    finally:
        db.close()
