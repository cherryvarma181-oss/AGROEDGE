# pyrefly: ignore [missing-import]
from apscheduler.schedulers.background import BackgroundScheduler
# pyrefly: ignore [missing-import]
from apscheduler.jobstores.sqlalchemy import SQLAlchemyJobStore
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_
from app.db.session import SessionLocal, engine
from app.models.listing import Listing, ListingStatusEnum
from app.models.wishlist import Wishlist
from app.models.delivery import Delivery, DeliveryStatus
from app.models.order import Order
from app.services.notification_service import notification_service
from datetime import datetime, timezone, timedelta
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# --- TASK RUNNERS (Top-level to be easily pickleable) ---

def activate_listing_task(listing_id: str):
    """Find and activate a specific listing."""
    db: Session = SessionLocal()
    try:
        listing = db.query(Listing).filter(
            Listing.id == listing_id,
            Listing.status == ListingStatusEnum.SCHEDULED
        ).first()

        if not listing:
            return

        listing.status = ListingStatusEnum.ACTIVE
        db.add(listing)

        # Schedule auction expiry if it is an auction
        if listing.price_type == "AUCTION" and listing.auction_end_time:
            from app.services.scheduler_service import scheduler_service
            run_date = listing.auction_end_time
            if run_date.tzinfo is None:
                run_date = run_date.replace(tzinfo=timezone.utc)
            scheduler_service.schedule_auction_timeout(listing.id, run_date)
        
        wishlisted_users = db.query(Wishlist.user_id).filter(
            Wishlist.listing_id == listing.id
        ).all()

        for (user_id,) in wishlisted_users:
            try:
                notification_service.emit_notification(
                    db,
                    recipient_id=user_id,
                    message=f"🔔 Live Now: The '{listing.title}' you were interested in has just started! Check it out.",
                    type="LISTING_LIVE",
                    link=f"/marketplace/{listing.id}"
                )
            except Exception as e:
                logger.error(f"Failed to notify user {user_id} for listing {listing.id}: {str(e)}")

        db.commit()
        logger.info(f"Successfully activated listing {listing_id}.")

    except Exception as e:
        logger.error(f"Error in activate_listing_task for {listing_id}: {str(e)}")
        db.rollback()
    finally:
        db.close()


def auto_confirm_delivery_task(delivery_id: str):
    """Auto-confirm a specific delivery."""
    db: Session = SessionLocal()
    try:
        delivery = db.query(Delivery).filter(
            Delivery.id == delivery_id,
            Delivery.status == DeliveryStatus.DELIVERED
        ).first()

        if not delivery:
            return

        # Abort if there is an active dispute
        from app.models.dispute import Dispute
        active_dispute = db.query(Dispute).filter(
            Dispute.order_id == delivery.order_id,
            Dispute.status.notin_(["RESOLVED_REFUNDED", "RESOLVED_REJECTED", "RESOLVED_PARTIAL", "CLOSED"])
        ).first()
        
        if active_dispute:
            logger.info(f"Auto-confirm aborted for Delivery {delivery_id}: Active dispute found.")
            return

        from app.services.wallet_service import wallet_service
        
        delivery.status = DeliveryStatus.CONFIRMED
        db.add(delivery)
        
        order = db.query(Order).filter(Order.id == delivery.order_id).first()
        if order:
            order.status = "CONFIRMED"
            db.add(order)
            
            try:
                wallet_service.credit_wallet(db, order.id)
                wallet_service.release_escrow_funds(db, order.id)
                
                if delivery.transporter_id:
                    from app.services.order_service import order_service
                    order_service.update_transporter_performance(db, delivery.transporter_id)
                    
                    try:
                        from app.models.transporter import TransporterProfile
                        transporter = db.query(TransporterProfile).get(delivery.transporter_id)
                        t_name = f"{transporter.first_name} {transporter.last_name}" if transporter else "your transporter"
                        
                        notification_service.emit_notification(
                            db,
                            order.buyer_id,
                            f"🌟 Order auto-confirmed. Please rate {t_name}.",
                            "NEW_REVIEW_REQUEST",
                            f"/orders/{order.id}?rate=transporter"
                        )
                    except: pass
                    
                logger.info(f"Auto-confirmed delivery for order {order.id} and initiated wallet credit.")
            except Exception as e:
                logger.error(f"Failed to auto-credit wallet for order {order.id}: {str(e)}")

        db.commit()
        logger.info(f"Successfully auto-confirmed delivery {delivery_id}.")

    except Exception as e:
        logger.error(f"Error in auto_confirm_delivery_task: {str(e)}")
        db.rollback()
    finally:
        db.close()


def check_auction_expiry_task(listing_id: str):
    """Automatically end an expired auction."""
    db: Session = SessionLocal()
    try:
        from app.api.v1.market_utils import check_auction_expiry
        
        listing = db.query(Listing).filter(
            Listing.id == listing_id,
            Listing.price_type == "AUCTION",
            Listing.status == ListingStatusEnum.ACTIVE
        ).first()
        
        if listing:
            try:
                check_auction_expiry(listing, db)
                db.commit()
                logger.info(f"Automatically ended auction for listing {listing.id}")
            except Exception as e:
                db.rollback()
                logger.error(f"Error ending auction {listing.id}: {str(e)}")

    except Exception as e:
        logger.error(f"Error in check_auction_expiry_task: {str(e)}")
    finally:
        db.close()


def trigger_auction_failover_task(winner_id: str):
    """Failover a timed out bid."""
    db: Session = SessionLocal()
    try:
        from app.models.auction_winner import AuctionWinner
        from app.api.v1.market_utils import trigger_auction_failover
        
        winner = db.query(AuctionWinner).filter(
            AuctionWinner.id == winner_id,
            AuctionWinner.status.in_([
                "PENDING",
                "PENDING_BUYER_CONFIRMATION",
                "BUYER_ACCEPTED",
                "AWAITING_PAYMENT"
            ])
        ).first()
        
        if winner:
            try:
                logger.info(f"Auction winner entry {winner.id} (rank {winner.rank}) of listing {winner.listing_id} has expired. Triggering failover.")
                
                winner.status = "EXPIRED"
                db.add(winner)
                
                listing = db.query(Listing).filter(Listing.id == winner.listing_id).first()
                if listing:
                    try:
                        notification_service.emit_notification(
                            db,
                            recipient_id=winner.buyer_id,
                            message=f"⏰ Your confirmation window for '{listing.title}' has expired. The auction will move to the next bidder.",
                            type="WINNER_EXPIRED",
                            link=f"/marketplace/{listing.id}"
                        )
                    except Exception as notif_err:
                        logger.error(f"Failed to send winner expiration notification: {str(notif_err)}")
                
                trigger_auction_failover(winner.listing_id, winner.rank, db)
                db.commit()
            except Exception as e:
                db.rollback()
                logger.error(f"Error handling timeout for winner {winner.id}: {str(e)}")
                    
    except Exception as e:
        logger.error(f"Error in trigger_auction_failover_task: {str(e)}")
    finally:
        db.close()


def escalate_dispatch_task(delivery_id: str):
    """Escalate a delivery dispatch."""
    from app.models.delivery import DispatchStage
    from app.services.matching_service import matching_service

    db: Session = SessionLocal()
    try:
        from sqlalchemy.orm import joinedload
        delivery = db.query(Delivery).filter(
            Delivery.id == delivery_id,
            Delivery.status == DeliveryStatus.PENDING,
            Delivery.dispatch_stage.in_([DispatchStage.AUTO_ASSIGN, DispatchStage.BROADCAST])
        ).options(
            joinedload(Delivery.order).joinedload(Order.listing).joinedload(Listing.seller),
            joinedload(Delivery.transporter)
        ).first()

        if not delivery:
            return

        try:
            stage_before = delivery.dispatch_stage.value
            matching_service.handle_timeout(db, str(delivery.id))
            stage_after = delivery.dispatch_stage.value if delivery.dispatch_stage else "unknown"
            logger.info(
                f"[Dispatch Timeout] Delivery {str(delivery.id)[:8]} escalated: "
                f"{stage_before} → {stage_after}"
            )
        except Exception as e:
            logger.error(f"[Dispatch Timeout] Failed to escalate delivery {delivery.id}: {e}")

    except Exception as e:
        logger.error(f"[Dispatch Timeout] Scheduler task error: {e}")
        db.rollback()
    finally:
        db.close()


def sweep_resolved_dispute_escrow_task():
    """
    Sweeper: Finds all resolved disputes where locked_balance is still > 0
    (stranded due to clawback not properly decrementing locked_balance),
    and releases the remaining funds back to available balance.
    """
    from app.services.wallet_service import wallet_service
    db: Session = SessionLocal()
    try:
        fixed = wallet_service.release_stranded_dispute_escrow(db)
        if fixed > 0:
            logger.info(f"[Dispute Escrow Sweeper] Released stranded funds for {fixed} wallet(s).")
    except Exception as e:
        logger.error(f"[Dispute Escrow Sweeper] Error: {str(e)}")
        db.rollback()
    finally:
        db.close()


def check_escrow_releases_task():
    """Sweeps for orders where the dispute window has expired and releases escrow funds."""
    from app.services.wallet_service import wallet_service
    from app.services.dispute_service import is_dispute_window_expired
    from app.models.setting import AppSetting
    from app.models.dispute import Dispute

    db: Session = SessionLocal()
    try:
        # Get settings once to pass to is_dispute_window_expired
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

        from sqlalchemy.orm import joinedload
        from app.models.user import User

        # Find orders that already have an active dispute to filter them out entirely
        active_disputes_subquery = db.query(Dispute.order_id).filter(
            Dispute.status.notin_(["RESOLVED_REFUNDED", "RESOLVED_REJECTED", "RESOLVED_PARTIAL", "CLOSED"])
        )

        # Bulk fetch all DELIVERED deliveries that DO NOT have an active dispute.
        # Eager load the order, buyer, and buyer's user to prevent lazy loading in the loop.
        deliveries = db.query(Delivery).filter(
            Delivery.status == DeliveryStatus.DELIVERED,
            Delivery.actual_delivery_time.isnot(None),
            ~Delivery.order_id.in_(active_disputes_subquery)
        ).options(
            # Order.buyer is a User (not a Buyer profile). Eager-load the User and
            # its credit score record to avoid lazy-loading inside the loop.
            joinedload(Delivery.order).joinedload(Order.buyer).joinedload(User.credit_score_record)
        ).all()

        for delivery in deliveries:
            order = delivery.order
            if not order: continue

            # Because we eager-loaded order.buyer.user, this check does no additional DB queries
            expired, _ = is_dispute_window_expired(db, order, settings_dict)

            if expired:
                released = wallet_service.release_escrow_funds(db, order.id)
                if released:
                    order.status = "CONFIRMED"
                    delivery.status = "CONFIRMED"
                    db.commit()
                    logger.info(f"Auto-confirmed & released escrow funds for Order {order.id}")

    except Exception as e:
        logger.error(f"Error in check_escrow_releases_task: {str(e)}")
        db.rollback()
    finally:
        db.close()


class SchedulerService:
    def __init__(self):
        self.scheduler = None

    def _init_scheduler(self):
        if self.scheduler is None:
            jobstores = {
                'default': SQLAlchemyJobStore(engine=engine, tablename='apscheduler_jobs')
            }
            self.scheduler = BackgroundScheduler(jobstores=jobstores)

    def start(self):
        """Start the background scheduler."""
        self._init_scheduler()
        if not self.scheduler.running:
            self.scheduler.start()
            logger.info("Background scheduler started (Event-Driven mode).")

            # Register periodic interval jobs
            try:
                self.scheduler.add_job(
                    check_escrow_releases_task,
                    'interval',
                    minutes=15,
                    id='escrow_sweeper',
                    replace_existing=True
                )
                logger.info("Registered escrow_sweeper interval job (every 15m).")
                
                self.scheduler.add_job(
                    sweep_resolved_dispute_escrow_task,
                    'interval',
                    minutes=30,
                    id='dispute_escrow_sweeper',
                    replace_existing=True
                )
                logger.info("Registered dispute_escrow_sweeper interval job (every 30m).")
            except Exception as e:
                logger.error(f"Failed to register interval jobs: {e}")

    def shutdown(self):
        """Shutdown the background scheduler."""
        if self.scheduler and self.scheduler.running:
            self.scheduler.shutdown()
            logger.info("Background scheduler shutdown.")
            
    # --- PUBLIC SCHEDULING METHODS ---
    
    def schedule_listing_activation(self, listing_id: str, run_date: datetime):
        self._init_scheduler()
        job_id = f'activate_listing_{listing_id}'
        try:
            self.scheduler.add_job(
                activate_listing_task,
                'date',
                run_date=run_date,
                args=[str(listing_id)],
                id=job_id,
                replace_existing=True,
                misfire_grace_time=None
            )
            logger.info(f"Scheduled listing activation for {listing_id} at {run_date}")
        except Exception as e:
            logger.error(f"Error scheduling listing activation for {listing_id}: {e}")

    def schedule_auction_timeout(self, listing_id: str, run_date: datetime):
        self._init_scheduler()
        job_id = f'auction_expiry_{listing_id}'
        try:
            self.scheduler.add_job(
                check_auction_expiry_task,
                'date',
                run_date=run_date,
                args=[str(listing_id)],
                id=job_id,
                replace_existing=True,
                misfire_grace_time=None
            )
            logger.info(f"Scheduled auction expiry check for {listing_id} at {run_date}")
        except Exception as e:
            logger.error(f"Error scheduling auction expiry check for {listing_id}: {e}")

    def schedule_auction_failover(self, winner_id: str, run_date: datetime):
        self._init_scheduler()
        job_id = f'auction_failover_{winner_id}'
        try:
            self.scheduler.add_job(
                trigger_auction_failover_task,
                'date',
                run_date=run_date,
                args=[str(winner_id)],
                id=job_id,
                replace_existing=True,
                misfire_grace_time=None
            )
            logger.info(f"Scheduled auction failover for winner {winner_id} at {run_date}")
        except Exception as e:
            logger.error(f"Error scheduling auction failover for {winner_id}: {e}")

    def schedule_delivery_auto_confirm(self, delivery_id: str, run_date: datetime):
        self._init_scheduler()
        job_id = f'auto_confirm_{delivery_id}'
        try:
            self.scheduler.add_job(
                auto_confirm_delivery_task,
                'date',
                run_date=run_date,
                args=[str(delivery_id)],
                id=job_id,
                replace_existing=True,
                misfire_grace_time=None
            )
            logger.info(f"Scheduled delivery auto-confirm for {delivery_id} at {run_date}")
        except Exception as e:
            logger.error(f"Error scheduling delivery auto-confirm for {delivery_id}: {e}")

    def schedule_dispatch_escalation(self, delivery_id: str, run_date: datetime):
        self._init_scheduler()
        job_id = f'dispatch_timeout_{delivery_id}'
        try:
            self.scheduler.add_job(
                escalate_dispatch_task,
                'date',
                run_date=run_date,
                args=[str(delivery_id)],
                id=job_id,
                replace_existing=True,
                misfire_grace_time=None
            )
            logger.info(f"Scheduled dispatch timeout escalation for {delivery_id} at {run_date}")
        except Exception as e:
            logger.error(f"Error scheduling dispatch timeout for {delivery_id}: {e}")

scheduler_service = SchedulerService()
