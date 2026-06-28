import math
from typing import Dict, Any
from app.models.transporter import VehicleType, BusinessType
from decimal import Decimal

class LogisticsPricingService:
    # 1. PRICING CONSTANTS (The "Slab" Model)
    BASE_FARE = 500.0  # Minimum for first 10km
    BASE_DISTANCE_THRESHOLD = 10.0  # km
    DISTANCE_RATE = 18.0  # per km after base threshold
    WEIGHT_RATE = 0.40  # per kg
    
    # 2. MULTIPLIERS (Risk/Handling)
    CATEGORY_MULTIPLIERS = {
        "GRAINS": 1.0,
        "VEGETABLES": 1.2,
        "FRUITS": 1.3,
        "DAIRY": 1.8,
        "MEAT": 2.2,
        "FERTILIZER": 1.1
    }
    
    VEHICLE_MULTIPLIERS = {
        VehicleType.OPEN: 1.0,
        VehicleType.CLOSED: 1.15,
        VehicleType.REFRIGERATED: 1.8,
        VehicleType.COLD_CHAIN: 2.2
    }

    # 3. PLATFORM FEE
    PLATFORM_MARGIN_PERCENT = 5.0  # 5%

    @staticmethod
    def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """
        Calculate the great circle distance in kilometers between two points 
        (Uses decimal degrees)
        """
        if None in (lat1, lon1, lat2, lon2):
            return 0.0
        
        # radius of earth in km
        r = 6371.0
        
        # Convert degrees to radians
        phi1, phi2 = math.radians(lat1), math.radians(lat2)
        dphi = math.radians(lat2 - lat1)
        dlambda = math.radians(lon2 - lon1)
        
        a = math.sin(dphi / 2)**2 + \
            math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2)**2
            
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
        return r * c

    @classmethod
    def calculate_estimated_travel_time(cls, distance_km: float) -> int:
        """
        Estimate travel time in minutes based on distance.
        Assumes average speed of 40 km/h for trucks, with a 30-min base for loading/unloading.
        """
        if distance_km <= 0:
            return 0
        
        avg_speed_kmh = 40.0
        travel_hours = distance_km / avg_speed_kmh
        travel_minutes = travel_hours * 60
        
        # Add buffer for loading, unloading, and traffic (30-60 mins depending on distance)
        buffer_minutes = 30 + min(60, (distance_km / 10)) 
        
        return int(travel_minutes + buffer_minutes)

    @classmethod
    def calculate_delivery_charge(
        cls, 
        distance_km: float, 
        weight_kg: float, 
        category: str = "GRAINS",
        vehicle_type: VehicleType = VehicleType.OPEN,
        db: Any = None
    ) -> Dict[str, float]:
        """
        Core Pricing Logic for VAMAN Logistics.
        - Calculates total buyer fee and transporter earning.
        """
        # Fetch dynamic commission if db is provided
        commission_percent = cls.PLATFORM_MARGIN_PERCENT
        if db:
            try:
                from app.models.setting import AppSetting
                setting = db.query(AppSetting).filter(AppSetting.key == "transporter_commission_percent").first()
                if setting:
                    commission_percent = float(setting.value)
            except Exception as e:
                print(f"DEBUG: Failed to fetch transporter commission setting: {e}")

        # Distance Component
        extra_dist = max(0.0, distance_km - cls.BASE_DISTANCE_THRESHOLD)
        distance_cost = cls.BASE_FARE + (extra_dist * cls.DISTANCE_RATE)
        
        # Weight Component
        weight_cost = weight_kg * cls.WEIGHT_RATE
        
        # Category/Risk Adjustment
        cat_mult = cls.CATEGORY_MULTIPLIERS.get(category.upper(), 1.0)
        vehicle_mult = cls.VEHICLE_MULTIPLIERS.get(vehicle_type, 1.0)
        
        final_subtotal = (distance_cost + weight_cost) * cat_mult * vehicle_mult
        
        # Platform Commission
        commission = final_subtotal * (commission_percent / 100.0)
        
        return {
            "total_buyer_fee": round(final_subtotal + commission, 2), # If we add on top
            "transporter_earning": round(final_subtotal, 2),
            "platform_margin": round(commission, 2),
            "distance_km": round(distance_km, 2),
            "weight_kg": round(weight_kg, 2),
            "applied_commission_percent": commission_percent
        }

logistics_pricing_service = LogisticsPricingService()
