from sqlalchemy import Column, String, Float, Integer, Boolean
from app.db.session import Base

class LogisticsConfig(Base):
    __tablename__ = "logistics_configs"

    id = Column(Integer, primary_key=True, index=True)
    is_active = Column(Boolean, default=True)
    
    base_fee = Column(Float, default=40.0)
    cost_per_km = Column(Float, default=5.0)
    rural_surcharge = Column(Float, default=20.0)
    weight_unit_cost = Column(Float, default=2.0) # per kg
    free_delivery_threshold = Column(Float, default=5000.0)
    max_delivery_radius_km = Column(Float, default=25.0)
    road_distance_multiplier = Column(Float, default=1.3) # Haversine to Road conversion

    def __repr__(self):
        return f"<LogisticsConfig(base_fee={self.base_fee}, cost_per_km={self.cost_per_km})>"
