from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List
from uuid import UUID
from app.api import dependencies
from app.models.user import User
from app.models.address import Address
from app.schemas.address import AddressCreate, AddressUpdate, AddressResponse

router = APIRouter()

@router.get("/", response_model=List[AddressResponse])
def get_addresses(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """List all addresses for the current user."""
    return db.query(Address).filter(Address.user_id == current_user.id).offset(skip).limit(limit).all()

@router.post("/", response_model=AddressResponse)
def create_address(
    address_in: AddressCreate,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """Create a new address for the current user."""
    # Build metadata for JSONB
    meta_keys = ["house_no", "street", "landmark", "area", "city"]
    address_data = address_in.dict()
    metadata_ = {k: address_data.pop(k) for k in meta_keys if k in address_data}
    
    # Check if a duplicate address already exists for this user
    query = db.query(Address).filter(
        Address.user_id == current_user.id,
        Address.role == address_in.role,
        Address.label == address_in.label,
        Address.district == address_in.district,
        Address.state == address_in.state,
        Address.pincode == address_in.pincode
    )
    if metadata_:
        query = query.filter(Address.metadata_.contains(metadata_))
        
    existing_address = query.first()

    if existing_address:
        # If it already exists, update default status if requested
        if address_in.is_default:
            db.query(Address).filter(
                Address.user_id == current_user.id,
                Address.is_default == True
            ).update({"is_default": False})
            existing_address.is_default = True
            db.add(existing_address)
            db.commit()
            db.refresh(existing_address)
        return existing_address

    # If setting as default, unset other defaults
    if address_in.is_default:
        db.query(Address).filter(
            Address.user_id == current_user.id,
            Address.is_default == True
        ).update({"is_default": False})
    
    address_data["metadata_"] = metadata_
    db_address = Address(
        user_id=current_user.id,
        **address_data
    )
    db.add(db_address)
    db.commit()
    db.refresh(db_address)
    return db_address

@router.put("/{address_id}", response_model=AddressResponse)
def update_address(
    address_id: UUID,
    address_in: AddressUpdate,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """Update an existing address."""
    db_address = db.query(Address).filter(
        Address.id == address_id,
        Address.user_id == current_user.id
    ).first()
    
    if not db_address:
        raise HTTPException(status_code=404, detail="Address not found")
    
    update_data = address_in.dict(exclude_unset=True)
    
    meta_keys = ["house_no", "street", "landmark", "area", "city"]
    
    # If setting as default, unset other defaults
    if update_data.get("is_default"):
        db.query(Address).filter(
            Address.user_id == current_user.id,
            Address.is_default == True
        ).update({"is_default": False})
        
    for field, value in update_data.items():
        if field in meta_keys:
            if db_address.metadata_ is None:
                db_address.metadata_ = {}
            new_meta = dict(db_address.metadata_)
            new_meta[field] = value
            db_address.metadata_ = new_meta
        else:
            setattr(db_address, field, value)
        
    db.add(db_address)
    db.commit()
    db.refresh(db_address)
    return db_address

@router.delete("/{address_id}")
def delete_address(
    address_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """Delete an address. Clears any listing/order references first to avoid FK violations."""
    from app.models.listing import Listing
    from app.models.order import Order
    
    db_address = db.query(Address).filter(
        Address.id == address_id,
        Address.user_id == current_user.id
    ).first()
    
    if not db_address:
        raise HTTPException(status_code=404, detail="Address not found")
    
    # Clear any listings referencing this address to avoid FK constraint violation
    db.query(Listing).filter(
        Listing.pickup_address_id == address_id
    ).update({"pickup_address_id": None})
    
    # Clear any orders referencing this address as pickup
    db.query(Order).filter(
        Order.pickup_address_id == address_id
    ).update({"pickup_address_id": None})

    # Clear any orders referencing this address as delivery
    db.query(Order).filter(
        Order.delivery_address_id == address_id
    ).update({"delivery_address_id": None})
        
    db.delete(db_address)
    db.commit()
    return {"message": "Address deleted successfully"}

@router.patch("/{address_id}/default", response_model=AddressResponse)
def set_default_address(
    address_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user: User = Depends(dependencies.get_current_user)
):
    """Set an address as default."""
    db.query(Address).filter(
        Address.user_id == current_user.id,
        Address.is_default == True
    ).update({"is_default": False})
    
    db_address = db.query(Address).filter(
        Address.id == address_id,
        Address.user_id == current_user.id
    ).first()
    
    if not db_address:
        raise HTTPException(status_code=404, detail="Address not found")
        
    db_address.is_default = True
    db.add(db_address)
    db.commit()
    db.refresh(db_address)
    return db_address
