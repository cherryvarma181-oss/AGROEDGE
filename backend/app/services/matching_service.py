import math
import asyncio
from typing import List, Optional
from sqlalchemy.orm import Session
import math
import asyncio
from typing import List, Optional, Any
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from app.models.transporter import TransporterProfile
from app.models.delivery import Delivery, DispatchStage, DeliveryStatus
from app.models.order import Order
from app.models.listing import Listing
from app.models.buyer import Buyer
from app.models.user import User
from app.models.setting import AppSetting
from app.services.notification_service import notification_service
from app.utils.geo_fallbacks import DISTRICT_CENTERS, PINCODE_COORDINATES
from app.services.market_logistics_service import market_logistics_service

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Calculate the great circle distance in kilometers between two points 
    on the earth (specified in decimal degrees)
    """
    if None in (lat1, lon1, lat2, lon2):
        return float('inf')
    
    # convert decimal degrees to radians 
    lat1, lon1, lat2, lon2 = map(math.radians, [lat1, lon1, lat2, lon2])

    # haversine formula 
    dlon = lon2 - lon1 
    dlat = lat2 - lat1 
    a = math.sin(dlat/2)**2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon/2)**2
    c = 2 * math.asin(math.sqrt(a)) 
    r = 6371 # Radius of earth in kilometers
    return c * r


def bayesian_rating(raw_rating: float, total_trips: int, prior: float = 4.25, min_trips: int = 10) -> float:
    """
    BAYESIAN RATING: New drivers treated as '4.25 - Unrated' until they complete 10 trips.
    This protects the priority of 4.9+ Veterans.
    
    - weight: 0.0 (new, 0 trips) → 1.0 (experienced, 10+ trips)
    - Result blends prior (4.25) with actual rating based on experience
    """
    weight = min(total_trips / min_trips, 1.0)
    return (weight * raw_rating) + ((1 - weight) * prior)


def experience_confidence(total_trips: int) -> float:
    """
    EXPERIENCE MULTIPLIER: The AI Score is multiplied by a 'Confidence Factor'
    based on 'Total Trips Completed.'
    
    - 0 trips → 0.5 confidence
    - 50 trips → 0.75 confidence
    - 100+ trips → 1.0 confidence
    """
    return min(1.0, 0.5 + (total_trips / 100) * 0.5)


class MatchingService:
    # Veteran thresholds from the doc
    VETERAN_TRIPS_THRESHOLD = 50
    TOP_TIER_TRIPS = 100
    TOP_TIER_RATING = 4.9
    HIGH_ACCEPTANCE_THRESHOLD = 95.0  # %
    
    # Rookie sandbox: 10% of low-risk jobs reserved for new transporters
    ROOKIE_SANDBOX_PERCENT = 0.10
    ROOKIE_MAX_DISTANCE_KM = 30  # "Short distance" threshold
    
    # Head-start bonus seconds for top-tier veterans
    VETERAN_HEAD_START_SECONDS = 10

    def _get_setting(self, db: Session, key: str, default: Any) -> Any:
        """Fetch a dynamic setting from the database with a fallback."""
        try:
            setting = db.query(AppSetting).filter(AppSetting.key == key).first()
            if setting:
                if isinstance(default, int): return int(setting.value)
                if isinstance(default, float): return float(setting.value)
                return setting.value
        except Exception:
            pass
        return default

    def calculate_trust_score(
        self, 
        transporter: TransporterProfile, 
        farmer_lat: float, 
        farmer_lon: float,
        farmer_village: Optional[str] = None,
        farmer_district: Optional[str] = None,
        max_radius: float = 50.0
    ) -> float:
        """
        VAMAN Trust Score formula (FINALIZED):
        Distance (40%) + Rating (30%) + Local-Priority (20%) + Completion Rate (10%)
        
        Enhanced with:
        - Bayesian Rating (protects veterans from inflated new-driver ratings)
        - Experience Confidence Multiplier
        - Acceptance Rate Boost for >95% consistency
        """
        trips = transporter.total_completed_trips or 0
        
        # 1. Distance Score (40%) - Normalized by transporter's own service radius
        effective_radius = max_radius
        if transporter.service_radius_km and transporter.service_radius_km > 0:
            effective_radius = float(transporter.service_radius_km)
            
        dist = haversine_distance(
            transporter.current_location_lat, transporter.current_location_lng, 
            farmer_lat, farmer_lon
        )
        distance_score = max(0, 1 - (dist / effective_radius)) if dist <= effective_radius else 0.0
        
        # 2. Rating Score (30%) — BAYESIAN
        raw_rating = transporter.rating if transporter.rating else 5.0
        adjusted_rating = bayesian_rating(raw_rating, trips)
        rating_score = adjusted_rating / 5.0
        
        # 3. Local-Priority (20%)
        local_priority_score = 0.0
        user_meta = transporter.user.address_metadata if transporter.user and transporter.user.address_metadata else {}
        t_village = user_meta.get("village")
        t_district = user_meta.get("district")
        
        if farmer_village and t_village and farmer_village.lower() == t_village.lower():
            local_priority_score = 1.0
        elif farmer_district and t_district and farmer_district.lower() == t_district.lower():
            local_priority_score = 0.7  # District match is good but village is better
            
        # 4. Completion Rate (10%)
        completion_score = (transporter.success_rate / 100.0) if transporter.success_rate else 1.0
        
        # Final weighted sum
        base_score = (
            (distance_score * 0.40) + 
            (rating_score * 0.30) + 
            (local_priority_score * 0.20) + 
            (completion_score * 0.10)
        )
        
        # EXPERIENCE CONFIDENCE MULTIPLIER
        confidence = experience_confidence(trips)
        base_score *= confidence
        
        # VETERAN BOOST (10-20%): Drivers with > 50 trips get priority
        if transporter.is_veteran or trips >= self.VETERAN_TRIPS_THRESHOLD:
            veteran_boost = 0.10 + min(0.10, (trips - self.VETERAN_TRIPS_THRESHOLD) / 500)
            base_score *= (1 + veteran_boost)
            
        # ACCEPTANCE RATE BOOST: Drivers with >95% acceptance prioritized 
        # even if slightly further away
        if transporter.acceptance_rate and transporter.acceptance_rate >= self.HIGH_ACCEPTANCE_THRESHOLD:
            base_score *= 1.05  # 5% boost for consistency
            
        return min(1.0, base_score)

    def _is_low_risk_job(self, delivery: Delivery, db: Session) -> bool:
        """
        Determine if a job is 'low-risk' for rookie sandbox allocation.
        Low-risk = short distance + non-perishable (grains).
        """
        try:
            # Optimize by utilizing pre-loaded relationships to avoid N+1 queries
            order = getattr(delivery, 'order', None)
            if not order:
                order = db.query(Order).get(delivery.order_id)
            if not order:
                return False
                
            listing = getattr(order, 'listing', None)
            if not listing:
                listing = db.query(Listing).get(order.listing_id)
            if not listing:
                return False
            
            # Check if short distance (using pickup location)
            pickup_lat = getattr(delivery, 'pickup_lat', None) or getattr(listing, 'pickup_lat', None)
            pickup_lng = getattr(delivery, 'pickup_lng', None) or getattr(listing, 'pickup_lng', None)
            dropoff_lat = getattr(delivery, 'dropoff_lat', None)
            dropoff_lng = getattr(delivery, 'dropoff_lng', None)
            
            if pickup_lat and pickup_lng and dropoff_lat and dropoff_lng:
                dist = haversine_distance(pickup_lat, pickup_lng, dropoff_lat, dropoff_lng)
                if dist > self.ROOKIE_MAX_DISTANCE_KM:
                    return False
            
            # For now, consider all short-distance jobs as low-risk
            # In production, check product category (grains vs perishables)
            return True
        except Exception:
            return False

    def _is_top_tier(self, transporter: TransporterProfile) -> bool:
        """Check if transporter qualifies for '10-Second Head Start'."""
        trips = transporter.total_completed_trips or 0
        rating = transporter.rating or 0
        return rating >= self.TOP_TIER_RATING and trips >= self.TOP_TIER_TRIPS

    def _get_nearby_transporters(self, db: Session, target_lat: float, target_lng: float, limit: int = 100) -> List[TransporterProfile]:
        """
        Use SQL bounding box and Math to retrieve only the absolute closest transporters directly from PostgreSQL.
        Prevents N+1 and Memory Exhaustion for high transporter counts.
        """
        if not target_lat or not target_lng or target_lat == 0.0 or target_lng == 0.0:
            # Fallback if no valid coordinates, return a random limit
            return db.query(TransporterProfile).filter(
                TransporterProfile.is_available == True,
                TransporterProfile.is_verified == True,
                TransporterProfile.is_active == True
            ).limit(limit).all()

        # Bounding box filter (Max radius 500km for long-haul transporters)
        max_radius_km = 500.0
        lat_diff = max_radius_km / 111.0
        
        import math
        from sqlalchemy import func
        
        # Calculate lng diff dynamically based on latitude to avoid squishing at poles
        cos_val = math.cos(math.radians(target_lat))
        cos_val = cos_val if cos_val != 0 else 1.0
        lng_diff = max_radius_km / (111.0 * cos_val)
        
        # Filter first by bounding box to use standard BTREE indexes
        query = db.query(TransporterProfile).filter(
            TransporterProfile.is_available == True,
            TransporterProfile.is_verified == True,
            TransporterProfile.is_active == True,
            TransporterProfile.current_location_lat.isnot(None),
            TransporterProfile.current_location_lng.isnot(None),
            TransporterProfile.current_location_lat.between(target_lat - lat_diff, target_lat + lat_diff),
            TransporterProfile.current_location_lng.between(target_lng - lng_diff, target_lng + lng_diff)
        )
        
        # Calculate exact distance in SQL to order
        target_lat_rad = math.radians(target_lat)
        target_lng_rad = math.radians(target_lng)
        
        # Haversine formula in SQL
        distance_col = (
            6371 * func.acos(
                func.least(1.0, func.cos(target_lat_rad) * func.cos(func.radians(TransporterProfile.current_location_lat)) * 
                func.cos(func.radians(TransporterProfile.current_location_lng) - target_lng_rad) + 
                func.sin(target_lat_rad) * func.sin(func.radians(TransporterProfile.current_location_lat)))
            )
        )
        
        # We order by this distance and limit
        # Because we added a bounding box, the DB only does this complex math on ~1000 rows instead of 100k
        return query.order_by(distance_col).limit(limit).all()

    def find_candidates(self, db: Session, delivery: Delivery) -> List[TransporterProfile]:
        """
        Find suitable candidates based on distance, availability, and trust score.
        Implements ROOKIE SANDBOX: 10% of low-risk jobs reserved for new transporters.
        """
        # Get farmer/pickup location from delivery or order -> listing
        farmer_lat, farmer_lng, farmer_village, farmer_district = self._get_pickup_info(db, delivery)

        # Filter available, verified transporters using optimized DB query
        transporters = self._get_nearby_transporters(db, farmer_lat, farmer_lng, limit=100)
        
        scored_transporters = []
        for t in transporters:
            # Skip if already excluded (rejected/timed out)
            if delivery.excluded_transporters and str(t.id) in [str(x) for x in delivery.excluded_transporters]:
                continue
                
            score = self.calculate_trust_score(
                t, farmer_lat, farmer_lng, farmer_village, farmer_district
            )
            scored_transporters.append((t, score))
            
        # Sort by score descending
        scored_transporters.sort(key=lambda x: x[1], reverse=True)
        
        # ROOKIE SANDBOX: 10% chance of assigning low-risk jobs to new drivers
        is_low_risk = self._is_low_risk_job(delivery, db)
        if is_low_risk and scored_transporters:
            import random
            if random.random() < self.ROOKIE_SANDBOX_PERCENT:
                # Find a rookie (< 10 trips) in the candidates
                rookies = [(t, s) for t, s in scored_transporters 
                          if (t.total_completed_trips or 0) < 10]
                if rookies:
                    # Move the best rookie to the top
                    best_rookie = rookies[0]
                    scored_transporters.remove(best_rookie)
                    scored_transporters.insert(0, best_rookie)
        
        return [t for t, score in scored_transporters]

    def _get_pickup_info(self, db: Session, delivery: Delivery):
        """Extract pickup coordinates and regional info from the delivery chain."""
        # First try delivery's own pickup location
        pickup_lat = getattr(delivery, 'pickup_lat', None)
        pickup_lng = getattr(delivery, 'pickup_lng', None)
        
        farmer_village = None
        farmer_district = None
        
        if pickup_lat and pickup_lng:
            # Try to get village/district from listing (Check pre-loaded first)
            order = getattr(delivery, 'order', None)
            if not order:
                order = db.query(Order).get(delivery.order_id)
            if order:
                listing = getattr(order, 'listing', None)
                if not listing:
                    listing = db.query(Listing).get(order.listing_id)
                if listing:
                    farmer_district = listing.district
                    # Get village from seller profile
                    if listing.seller:
                        farmer_village = getattr(listing.seller, 'village', None)
            return pickup_lat, pickup_lng, farmer_village, farmer_district
        
        # Fallback: get from order -> listing -> seller (Check pre-loaded first)
        order = getattr(delivery, 'order', None)
        if not order:
            order = db.query(Order).get(delivery.order_id)
        if not order:
            return 0.0, 0.0, None, None
            
        listing = getattr(order, 'listing', None)
        if not listing:
            listing = db.query(Listing).get(order.listing_id)
        if not listing:
            return 0.0, 0.0, None, None
        
        # Try listing's pickup location
        farmer_lat = getattr(listing, 'pickup_lat', None) or 0.0
        farmer_lng = getattr(listing, 'pickup_lng', None) or 0.0
        farmer_district = listing.district
        farmer_village = None
        
        # Get seller's location as fallback (FROM PROFILES, NOT USER MODEL)
        if (not farmer_lat or farmer_lat == 0.0) and listing.seller:
            profile = getattr(listing.seller, 'farmer_profile', None) or getattr(listing.seller, 'seller_profile', None)
            if profile:
                farmer_lat = getattr(profile, 'latitude', 0.0) or (getattr(profile, 'current_location_lat', 0.0) if hasattr(profile, 'current_location_lat') else 0.0)
                farmer_lng = getattr(profile, 'longitude', 0.0) or (getattr(profile, 'current_location_lng', 0.0) if hasattr(profile, 'current_location_lng') else 0.0)
                
            # Fallback to User level village
            if not farmer_village:
                user_meta = listing.seller.address_metadata if listing.seller and listing.seller.address_metadata else {}
                farmer_village = user_meta.get("village")
            
        # NEW: Pincode fallback if NO coordinates (MUCH more accurate than district)
        if (not farmer_lat or farmer_lat == 0.0):
            pincode = getattr(listing, 'pickup_pincode', None)
            if pincode:
                pincode_str = str(pincode).strip()
                fallback_lat, fallback_lng = PINCODE_COORDINATES.get(pincode_str, (0.0, 0.0))
                if fallback_lat:
                    farmer_lat, farmer_lng = fallback_lat, fallback_lng
                    print(f"DEBUG: Used pincode coordinates for '{pincode_str}': {farmer_lat}, {farmer_lng}")

        # NEW: District fallback if STILL no coordinates
        if (not farmer_lat or farmer_lat == 0.0) and farmer_district:
            fallback_lat, fallback_lng = DISTRICT_CENTERS.get(farmer_district.upper().strip(), (0.0, 0.0))
            if fallback_lat:
                farmer_lat, farmer_lng = fallback_lat, fallback_lng
                print(f"DEBUG: Used fallback coordinates for district '{farmer_district}': {farmer_lat}, {farmer_lng}")
            
        return farmer_lat, farmer_lng, farmer_village, farmer_district

    def start_dispatch(self, db: Session, delivery: Delivery, notify: bool = True):
        """
        Start Stage 1: AUTO-ASSIGNMENT (Target: The "Best Partner")
        - Time: 0 - 30 Seconds
        - The SINGLE highest-scoring driver gets a 30-second notification
        - TOP-TIER drivers (4.9+ rating, 100+ trips) get a 10-second head start
        - notify: If False, only soft-locks the candidate without sending alert (Stage 0)
        """
        candidates = self.find_candidates(db, delivery)
        # Resolved coordinates from chain or fallback
        p_lat, p_lng, p_village, p_district = self._get_pickup_info(db, delivery)
        
        # Persist resolved coordinates if they are missing from the delivery record
        if delivery.pickup_lat is None or delivery.pickup_lat == 0.0:
            delivery.pickup_lat = p_lat
            delivery.pickup_lng = p_lng
            db.add(delivery)
            db.flush()
        
        if not candidates:
            # No candidates found, move directly to broadcast
            delivery.dispatch_stage = DispatchStage.BROADCAST
            broadcast_mins = self._get_setting(db, "logistics_broadcast_timeout_minutes", 5)
            delivery.stage_expires_at = datetime.now(timezone.utc) + timedelta(minutes=broadcast_mins)
            db.commit()
            
            from app.services.scheduler_service import scheduler_service
            scheduler_service.schedule_dispatch_escalation(delivery.id, delivery.stage_expires_at)
            
            # NOTIFY: Broadcast to 10 closest verified transporters using optimized DB query
            top_10_closest = self._get_nearby_transporters(db, p_lat, p_lng, limit=10)
            
            for t in top_10_closest:
                try:
                    notification_service.emit_notification(
                        db,
                        t.user_id,
                        f"📢 New Job Available! A delivery for '{delivery.id}' is now on the board.",
                        "JOB_BROADCAST",
                        f"/transporter-dashboard?tab=available"
                    )
                except Exception: pass
            return

        # NEW: Calculate and save Delivery Price & Dropoff before dispatching
        try:
            order = getattr(delivery, 'order', None)
            if not order:
                order = db.query(Order).get(delivery.order_id)
            if order:
                pickup_lat, pickup_lng, _, _ = self._get_pickup_info(db, delivery)

                # Priority 1: Direct coordinates in delivery record
                if not delivery.dropoff_lat or delivery.dropoff_lat == 0.0:
                    # Priority 2: The selected checkout address saved on the order
                    if order.delivery_latitude and order.delivery_longitude:
                        delivery.dropoff_lat = float(order.delivery_latitude)
                        delivery.dropoff_lng = float(order.delivery_longitude)
                        resolved_from_addr = True
                    else:
                        resolved_from_addr = False

                    # Priority 3: Extract from specific delivery address
                    if not resolved_from_addr and order.delivery_address:
                        import re
                        from app.utils.geo_fallbacks import PINCODE_COORDINATES, DISTRICT_CENTERS
                        
                        # Try Pincode
                        pincode_match = re.search(r'\b\d{6}\b', order.delivery_address)
                        if pincode_match:
                            fb_lat, fb_lng = PINCODE_COORDINATES.get(pincode_match.group(), (None, None))
                            if fb_lat:
                                delivery.dropoff_lat, delivery.dropoff_lng = fb_lat, fb_lng
                                resolved_from_addr = True
                        
                        # Try District Name
                        if not resolved_from_addr:
                            addr_upper = order.delivery_address.upper()
                            for district, coords in DISTRICT_CENTERS.items():
                                if district in addr_upper:
                                    delivery.dropoff_lat, delivery.dropoff_lng = coords
                                    resolved_from_addr = True
                                    break
                    
                    # Priority 4: Fallback to Buyer Profile
                    if not resolved_from_addr:
                        buyer_profile = None
                        if order.buyer and order.buyer.buyer_profile:
                            buyer_profile = order.buyer.buyer_profile
                        else:
                            buyer_profile = db.query(Buyer).filter(Buyer.user_id == order.buyer_id).first()
                            
                        if buyer_profile and buyer_profile.latitude and buyer_profile.longitude:
                            delivery.dropoff_lat = buyer_profile.latitude
                            delivery.dropoff_lng = buyer_profile.longitude
                        elif buyer_profile and buyer_profile.pincode:
                            from app.utils.geo_fallbacks import PINCODE_COORDINATES
                            fb_lat, fb_lng = PINCODE_COORDINATES.get(str(buyer_profile.pincode).strip(), (None, None))
                            if fb_lat:
                                delivery.dropoff_lat, delivery.dropoff_lng = fb_lat, fb_lng
                # Transporter gets 90% of what the buyer paid
                payout_ratio = 0.9
                if order.delivery_fee and order.delivery_fee > 0:
                    delivery.estimated_price = float(order.delivery_fee * Decimal(str(payout_ratio)))
                    delivery.remarks = f"System Estimate: ₹{order.delivery_fee} (Your Earning: ₹{delivery.estimated_price})"
                else:
                    # Fallback to re-calculation using the UNIFIED market service
                    # Determine category for multiplier
                    listing = getattr(order, 'listing', None)
                    if not listing:
                        listing = db.query(Listing).get(order.listing_id)
                    
                    pricing = market_logistics_service.calculate_delivery_charge(
                        db=db,
                        pickup_lat=pickup_lat,
                        pickup_lng=pickup_lng,
                        dropoff_lat=delivery.dropoff_lat,
                        dropoff_lng=delivery.dropoff_lng,
                        weight_kg=float(order.quantity),
                        order_value=float(order.total_price or 0)
                    )
                    
                    total_fee = Decimal(str(pricing["total_fee"]))
                    delivery.estimated_price = float(total_fee * Decimal(str(payout_ratio)))
                    delivery.remarks = f"System Estimate: ₹{total_fee} (Your Earning: ₹{delivery.estimated_price})"
                
                # [NEW] Calculate ETA using unified service
                from app.services.market_logistics_service import market_logistics_service
                raw_dist = market_logistics_service.haversine_distance(
                    pickup_lat, pickup_lng, delivery.dropoff_lat, delivery.dropoff_lng
                )
                eta_data = market_logistics_service.calculate_estimated_eta(raw_dist * 1.3, float(order.quantity))
                delivery.estimated_eta = datetime.now(timezone.utc) + timedelta(hours=eta_data["total_hours"])
                
        except Exception as e:
            print(f"Pricing calculation failed: {e}")

        # Stage 1: Assign to top driver
        top_driver = candidates[0]
        delivery.transporter_id = top_driver.id  # Soft-lock
        delivery.dispatch_stage = DispatchStage.AUTO_ASSIGN
        
        # VETERAN "10-SECOND HEAD START":
        # Top-tier drivers get 40s (30 + 10) to decide
        base_timeout_mins = self._get_setting(db, "logistics_auto_assign_timeout_minutes", 0.5)
        base_timeout = int(base_timeout_mins * 60)
        veteran_bonus = self._get_setting(db, "logistics_veteran_bonus", self.VETERAN_HEAD_START_SECONDS)
        
        if self._is_top_tier(top_driver):
            timeout = base_timeout + veteran_bonus
        else:
            timeout = base_timeout
            
        delivery.stage_expires_at = datetime.now(timezone.utc) + timedelta(seconds=timeout)
        
        # Store other candidates for Stage 2 (top 10)
        delivery.candidate_transporters = [c.id for c in candidates[1:11]] 
        db.commit()
        
        from app.services.scheduler_service import scheduler_service
        scheduler_service.schedule_dispatch_escalation(delivery.id, delivery.stage_expires_at)
        
        if not notify:
            print(f"LOGISTICS: Pre-matched transporter {top_driver.id} (not notified yet)")
            return

        # Notify ALL priority candidates simultaneously
        priority_candidates = [top_driver]
        # Fetch actual transporter objects for the candidate IDs
        if delivery.candidate_transporters:
            backup_transporters = db.query(TransporterProfile).filter(TransporterProfile.id.in_(delivery.candidate_transporters)).all()
            priority_candidates.extend(backup_transporters)

        try:
            order = getattr(delivery, 'order', None)
            if not order:
                order = db.query(Order).get(delivery.order_id)
            if order and order.listing:
                for candidate in priority_candidates:
                    is_top = candidate.id == top_driver.id
                    msg = f"🚛 {'Priority' if is_top else 'New'} Job: {order.listing.title}. First to accept wins!"
                    print(f"DEBUG: Emitting NEW_JOB_ASSIGNMENT to user {candidate.user_id} (transporter {candidate.id})")
                    notification_service.emit_notification(
                        db,
                        candidate.user_id,
                        msg,
                        "NEW_JOB_ASSIGNMENT",
                        f"/transporter-dashboard?tab=available"
                    )
            else:
                print(f"DEBUG: Could not notify drivers - order or listing missing for delivery {delivery.id}")
        except Exception as e:
            print(f"DEBUG: Notification failed: {e}")

    def handle_timeout(self, db: Session, delivery_id: str):
        """
        Transition between stages when timeout occurs.
        Stage 1 (AUTO_ASSIGN) → Try next candidate → ... → Stage 2 (BROADCAST) → Stage 3 (BIDDING)
        """
        delivery = db.query(Delivery).get(delivery_id)
        if not delivery or delivery.status.value != "PENDING":
            return False

        # Get pickup coordinates for broadcast filtering
        p_lat, p_lng, p_village, p_district = self._get_pickup_info(db, delivery)

        if delivery.dispatch_stage == DispatchStage.AUTO_ASSIGN:
            # Stage 1 (Priority) timed out -> Move to Stage 2: BROADCAST
            # No need to iterate sequentially anymore - all candidates were tried in parallel
            
            # Do NOT exclude the 'soft-locked' driver if they didn't accept the exclusive Stage 1 offer.
            # They just lose priority and must compete in the BROADCAST and BIDDING stages.
            # Do NOT exclude other candidates either.
            excluded = list(delivery.excluded_transporters or [])
            
            delivery.excluded_transporters = excluded # Keep existing exclusions (e.g. manual rejects)
            delivery.transporter_id = None
            delivery.candidate_transporters = []
            
            delivery.dispatch_stage = DispatchStage.BROADCAST
            broadcast_mins = self._get_setting(db, "logistics_broadcast_timeout_minutes", 5)
            delivery.stage_expires_at = datetime.now(timezone.utc) + timedelta(minutes=broadcast_mins)
            db.commit()
            
            from app.services.scheduler_service import scheduler_service
            scheduler_service.schedule_dispatch_escalation(delivery.id, delivery.stage_expires_at)
            
            # Notify the 10 closest verified transporters using optimized DB query
            top_10_candidates = self._get_nearby_transporters(db, p_lat, p_lng, limit=10)
            
            # Further filter out any exclusions
            top_10_candidates = [t for t in top_10_candidates if str(t.id) not in [str(x) for x in (delivery.excluded_transporters or [])]]
            
            for t in top_10_candidates:
                try:
                    notification_service.emit_notification(
                        db,
                        t.user_id,
                        f"📢 Job Broadcast: A delivery is now available for all! First to accept wins.",
                        "JOB_BROADCAST",
                        f"/transporter-dashboard?tab=available"
                    )
                except Exception:
                    pass
            return False # Moved to BROADCAST
            
        elif delivery.dispatch_stage == DispatchStage.BROADCAST:
            # Stage 2 timed out → Move to Stage 3: BIDDING (Live Load Board)
            delivery.dispatch_stage = DispatchStage.BIDDING
            delivery.stage_expires_at = None  # Bidding has no strict expiry
            db.commit()
            
            # Notify all verified transporters about the load board within radius using DB optimized query
            # For the load board, we might want to notify more people, so we use a higher limit like 100
            nearby_transporters = self._get_nearby_transporters(db, p_lat, p_lng, limit=100)
            
            for t in nearby_transporters:
                t_id = t.id
                if str(t_id) not in [str(x) for x in (delivery.excluded_transporters or [])]:
                    try:
                        notification_service.emit_notification(
                            db,
                            t.user_id,
                            f"🏷️ New job on Load Board! Submit your bid now.",
                            "LOAD_BOARD_UPDATE",
                            f"/transporter-dashboard?tab=loadboard"
                        )
                    except Exception:
                        pass
        elif delivery.dispatch_stage == DispatchStage.BIDDING:
            # Stage 3 timeout check (Payment lock timeout)
            # Find the bid that was AWAITING_PAYMENT and revert it
            from app.models.transporter_bid import TransporterBid
            locked_bid = db.query(TransporterBid).filter(
                TransporterBid.delivery_id == delivery.id,
                TransporterBid.status == "AWAITING_PAYMENT"
            ).first()
            if locked_bid:
                locked_bid.status = "PENDING"
                db.add(locked_bid)
            delivery.stage_expires_at = None
            db.add(delivery)
            db.commit()

    def check_transporter_movement(self, db: Session, delivery_id: str):
        """
        NO-FAIL AUTO-REASSIGNMENT:
        If a transporter accepts but doesn't move toward the farm, 
        the system proactively cancels and restarts Stage 2.
        """
        delivery = db.query(Delivery).get(delivery_id)
        if not delivery or delivery.dispatch_stage != DispatchStage.ASSIGNED:
            return
        if not delivery.transporter_id:
            return
            
        transporter = db.query(TransporterProfile).get(delivery.transporter_id)
        if not transporter:
            return
            
        # Check if transporter has moved from their location at time of acceptance
        # by comparing current location with pickup location
        pickup_lat = getattr(delivery, 'pickup_lat', None)
        pickup_lng = getattr(delivery, 'pickup_lng', None)
        
        if not pickup_lat or not pickup_lng:
            return
            
        last_lat = getattr(delivery, 'last_transporter_lat', None) or transporter.current_location_lat
        last_lng = getattr(delivery, 'last_transporter_lng', None) or transporter.current_location_lng
        
        if not last_lat or not last_lng:
            return
        
        current_dist = haversine_distance(last_lat, last_lng, pickup_lat, pickup_lng)
        
        # If transporter hasn't moved significantly in the check window
        # and is still far from pickup (> 2km), trigger reassignment
        if current_dist > 2.0:
            # Calculate time since acceptance
            accepted_at = delivery.stage_expires_at - timedelta(seconds=30)
            elapsed = (datetime.now(timezone.utc) - accepted_at).total_seconds()
            
            # If more than X minutes passed and no significant movement
            movement_check_mins = self._get_setting(db, "logistics_movement_check_minutes", 10)
            if elapsed > (movement_check_mins * 60):  # 10 minutes
                # Auto-reassign: cancel current and restart broadcast
                excluded = list(delivery.excluded_transporters or [])
                excluded.append(delivery.transporter_id)
                delivery.excluded_transporters = excluded
                delivery.transporter_id = None
                delivery.dispatch_stage = DispatchStage.BROADCAST
                
                broadcast_mins = self._get_setting(db, "logistics_broadcast_timeout_minutes", 5)
                delivery.stage_expires_at = datetime.now(timezone.utc) + timedelta(minutes=broadcast_mins)
                db.commit()
                
                from app.services.scheduler_service import scheduler_service
                scheduler_service.schedule_dispatch_escalation(delivery.id, delivery.stage_expires_at)
                
                # Notify about the reassignment
                self.handle_timeout(db, str(delivery.id))


matching_service = MatchingService()
