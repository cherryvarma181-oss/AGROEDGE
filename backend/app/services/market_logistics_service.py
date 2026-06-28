import math
from typing import Optional
from sqlalchemy.orm import Session
from app.models.logistics_pricing import LogisticsConfig

class MarketLogisticsService:
    @staticmethod
    def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Calculate straight-line distance between two points."""
        if None in (lat1, lon1, lat2, lon2):
            return 0.0
        
        R = 6371.0 # Radius of Earth
        dlat = math.radians(lat2 - lat1)
        dlon = math.radians(lon2 - lon1)
        
        a = math.sin(dlat / 2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2)**2
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
        return R * c

    def get_config(self, db: Session) -> LogisticsConfig:
        """Fetch active logistics configuration or use defaults."""
        config = db.query(LogisticsConfig).filter(LogisticsConfig.is_active == True).first()
        if not config:
            # Fallback to hardcoded defaults if DB is empty
            return LogisticsConfig(
                base_fee=40.0,
                cost_per_km=5.0,
                rural_surcharge=20.0,
                weight_unit_cost=2.0,
                free_delivery_threshold=0.0,
                max_delivery_radius_km=25.0,
                road_distance_multiplier=1.3
            )
        return config

    def calculate_delivery_charge(
        self,
        db: Session,
        pickup_lat: float,
        pickup_lng: float,
        dropoff_lat: float,
        dropoff_lng: float,
        weight_kg: float = 1.0,
        order_value: float = 0.0,
        is_rural: bool = False
    ) -> dict:
        """
        Production-level delivery fee calculation based on distance, weight, and rules.
        """
        config = self.get_config(db)
        
        # 1. Straight line distance
        raw_distance = self.haversine_distance(pickup_lat, pickup_lng, dropoff_lat, dropoff_lng)
        
        # 2. Road distance estimation
        road_distance = raw_distance * config.road_distance_multiplier
        
        # 3. Radius validation
        if road_distance > config.max_delivery_radius_km:
            # Note: We return distance but might want to flag this for the UI
            pass

        # 5. Core calculation
        # Fee = Base + (Distance * Rate) + (Weight * WeightRate)
        distance_fee = road_distance * config.cost_per_km
        weight_fee = weight_kg * config.weight_unit_cost
        subtotal = config.base_fee + distance_fee + weight_fee
        
        # 6. Rural surcharge
        surcharge = config.rural_surcharge if is_rural else 0.0
        final_fee = subtotal + surcharge

        # 7. Apply Free delivery threshold (Removed as per requirement)
        is_free = False
        
        # 8. ETA Estimation
        eta = self.calculate_estimated_eta(road_distance, weight_kg)

        # ── LOGGING FOR DEBUGGING ──
        print(f"DEBUG Logistics: Dist={road_distance:.2f}km, Weight={weight_kg}kg, OrderValue={order_value}")
        print(f"DEBUG Logistics: Config (ID={config.id if hasattr(config, 'id') else 'None'}): "
              f"Base={config.base_fee}, Cost/KM={config.cost_per_km}, WeightCost={config.weight_unit_cost}, "
              f"Rural={config.rural_surcharge}, Radius={config.max_delivery_radius_km}km")
        print(f"DEBUG Logistics: Components: Base={config.base_fee}, DistFee={distance_fee}, WeightFee={weight_fee}, Rural={surcharge}")
        print(f"DEBUG Logistics: Total={final_fee}, IsFree={is_free}")

        return {
            "total_fee": float(round(final_fee, 2)),
            "base_fee": float(config.base_fee or 0),
            "distance_fee": float(round(distance_fee, 2)),
            "weight_fee": float(round(weight_fee, 2)),
            "rural_surcharge": float(surcharge),
            "distance_km": float(round(road_distance, 2)),
            "is_free": bool(is_free),
            "out_of_radius": road_distance > (config.max_delivery_radius_km or 25.0),
            "message": "Free delivery achieved!" if is_free else ("Out of delivery radius" if road_distance > (config.max_delivery_radius_km or 25.0) else ""),
            "estimated_eta": eta
        }

    @staticmethod
    def calculate_estimated_eta(distance_km: float, weight_kg: float = 0.0) -> dict:
        """
        Estimate delivery time based on distance and weight.
        Returns structured ETA with handling time + transit time.
        
        Assumptions:
        - 1 day handling (packing, dispatch, transporter assignment)
        - Average truck speed: 35 km/h (Indian rural/semi-urban roads)
        - Buffer: 30 min base + 1 min per 10km for loading/stops
        - Heavy loads (>500kg) add 0.5 day for logistics coordination
        """
        if distance_km <= 0:
            return {
                "handling_hours": 24,
                "transit_hours": 0,
                "total_hours": 24,
                "display_text": "~1 day (Local pickup)",
                "eta_min_hours": 12,
                "eta_max_hours": 36
            }
        
        # Handling time: 1 day base, +0.5 day for heavy loads
        handling_hours = 24
        if weight_kg > 500:
            handling_hours += 12  # Extra coordination time
        
        # Transit calculation
        avg_speed_kmh = 35.0  # Realistic for Indian agricultural transport
        travel_hours = distance_km / avg_speed_kmh
        
        # Buffer for loading, rest stops, traffic (30 min base + distance scaling)
        buffer_hours = 0.5 + (distance_km / 600)  # ~1 extra hour per 600km
        
        transit_hours = travel_hours + buffer_hours
        total_hours = handling_hours + transit_hours
        
        # Generate human-readable display text
        total_days = total_hours / 24
        if total_days < 1:
            display_text = "Same day delivery"
        elif total_days < 2:
            display_text = "1-2 days"
        elif total_days < 4:
            display_text = f"{int(total_days)}-{int(total_days) + 1} days"
        elif total_days < 7:
            display_text = f"{int(total_days)}-{int(total_days) + 2} days"
        else:
            display_text = f"{int(total_days)}-{int(total_days) + 3} days"
        
        # Min/Max range (±20% of total)
        eta_min_hours = max(12, total_hours * 0.8)
        eta_max_hours = total_hours * 1.2
        
        return {
            "handling_hours": round(handling_hours, 1),
            "transit_hours": round(transit_hours, 1),
            "total_hours": round(total_hours, 1),
            "display_text": display_text,
            "eta_min_hours": round(eta_min_hours, 1),
            "eta_max_hours": round(eta_max_hours, 1)
        }


market_logistics_service = MarketLogisticsService()