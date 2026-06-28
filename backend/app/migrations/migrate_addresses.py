import sys
import os
from sqlalchemy.orm import Session
from uuid import uuid4

# Add the parent directory to sys.path to allow importing from app
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')))

from app.db.session import SessionLocal
from app.models.listing import Listing
from app.models.order import Order
from app.models.address import Address
from app.models.user import User
from app.models.review import Review # Needed for User mapper

def migrate_listings(db: Session):
    print("Migrating Listing addresses...")
    listings = db.query(Listing).filter(Listing.pickup_address_id == None).all()
    count = 0
    for l in listings:
        if l.pickup_district or l.pickup_state or l.pickup_lat:
            # Create a new address entry
            addr = Address(
                id=uuid4(),
                user_id=l.seller_user_id,
                role="SELLER",
                label=l.pickup_name or "Pickup Location",
                house_no="",
                street="",
                area=l.pickup_village or "",
                city=l.pickup_village or "",
                district=l.pickup_district or l.district or "Unknown",
                state=l.pickup_state or l.state or "Unknown",
                pincode=l.pickup_pincode or "000000",
                latitude=l.pickup_lat or 0.0,
                longitude=l.pickup_lng or 0.0,
                is_default=True
            )
            db.add(addr)
            db.flush()
            l.pickup_address_id = addr.id
            count += 1
    db.commit()
    print(f"Successfully migrated {count} listings.")

def migrate_orders(db: Session):
    print("Migrating Order addresses...")
    orders = db.query(Order).filter(Order.delivery_address_id == None).all()
    count = 0
    for o in orders:
        if o.delivery_district or o.delivery_state or o.delivery_latitude:
            # Create a new address entry for delivery
            addr = Address(
                id=uuid4(),
                user_id=o.buyer_id,
                role="BUYER",
                label=o.delivery_name or "Delivery Location",
                house_no="",
                street=o.delivery_address or "",
                area=o.delivery_village or "",
                city=o.delivery_village or "",
                district=o.delivery_district or "Unknown",
                state=o.delivery_state or "Unknown",
                pincode=o.delivery_pincode or "000000",
                latitude=float(o.delivery_latitude) if o.delivery_latitude else 0.0,
                longitude=float(o.delivery_longitude) if o.delivery_longitude else 0.0,
                is_default=False
            )
            db.add(addr)
            db.flush()
            o.delivery_address_id = addr.id
            
            # Also sync pickup address from listing if missing
            if not o.pickup_address_id and o.listing and o.listing.pickup_address_id:
                o.pickup_address_id = o.listing.pickup_address_id
            
            count += 1
    db.commit()
    print(f"Successfully migrated {count} orders.")

if __name__ == "__main__":
    db = SessionLocal()
    try:
        migrate_listings(db)
        migrate_orders(db)
        print("Migration completed successfully.")
    except Exception as e:
        print(f"Migration failed: {e}")
        db.rollback()
    finally:
        db.close()
