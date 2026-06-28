"""
Cross-Role KYC Synchronization Service (Write-Through Cache)

When a user updates shared fields (identity, location, banking) in one role's profile,
this service cascades those updates to ALL other existing profiles belonging to that user_id.

This prevents "Data Drift" — where the same user has different bank accounts or addresses
across different role profiles.

Architecture:
    Farmer updates bank_account_number → sync_shared_fields() →
        Seller profile updated ✓
        Buyer profile updated ✓
        Transporter profile updated ✓
"""
import logging
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

# ── Shared field definitions ──
# These are the fields that MUST stay consistent across all role profiles.
SHARED_IDENTITY_FIELDS = [
    'first_name', 'middle_name', 'last_name',
    'date_of_birth', 'gender',
]

SHARED_LOCATION_FIELDS = [
    'country', 'state', 'district', 'village',
    'pincode', 'address',
]

SHARED_KYC_FIELDS = [
    'id_type', 'id_number', 'id_document_url',
    'photo_url',
]

SHARED_BANKING_FIELDS = [
    'bank_name', 'bank_account_number', 'ifsc_code',
    'bank_verified', 'payout_enabled', 'blank_check_url'
]

ALL_SHARED_FIELDS = (
    SHARED_IDENTITY_FIELDS +
    SHARED_LOCATION_FIELDS +
    SHARED_KYC_FIELDS +
    SHARED_BANKING_FIELDS
)


def sync_shared_fields(db: Session, user_id: int, updated_data: dict, source_role: str = None):
    """
    Cascade updated shared fields to all OTHER existing role profiles for this user.
    
    Args:
        db: SQLAlchemy session
        user_id: The user's ID
        updated_data: Dict of field_name -> new_value from the profile update
        source_role: The role that triggered the update (to avoid self-update loops)
    """
    from app.models.user import User
    from app.models.farmer import Farmer
    from app.models.seller import Seller
    from app.models.buyer import Buyer
    from app.models.transporter import TransporterProfile

    # Filter to only shared fields that were actually updated
    shared_updates = {
        k: v for k, v in updated_data.items()
        if k in ALL_SHARED_FIELDS and v is not None
    }

    if not shared_updates:
        return  # Nothing to sync

    # Build the profile → role map
    role_models = {
        'farmer': (Farmer, 'user_id'),
        'seller': (Seller, 'user_id'),
        'buyer': (Buyer, 'user_id'),
        'transporter': (TransporterProfile, 'user_id'),
    }

    synced_roles = []

    for role, (model, fk_column) in role_models.items():
        if role == source_role:
            continue  # Don't sync back to the source

        profile = db.query(model).filter(getattr(model, fk_column) == user_id).first()
        if not profile:
            continue  # No profile for this role

        changed = False
        for field, value in shared_updates.items():
            if hasattr(profile, field):
                # Avoid writing to read-only properties (which delegate to User model)
                prop = getattr(model, field, None)
                if isinstance(prop, property) and prop.fset is None:
                    continue
                try:
                    current_val = getattr(profile, field, None)
                    if current_val != value:
                        setattr(profile, field, value)
                        changed = True
                except AttributeError:
                    pass

        if changed:
            db.add(profile)
            synced_roles.append(role)

    if synced_roles:
        db.flush()  # Don't commit — let the caller control the transaction
        logger.info(
            f"[KYC-SYNC] user_id={user_id} | source={source_role} | "
            f"synced to: {synced_roles} | fields: {list(shared_updates.keys())}"
        )


# ── User model fields that can receive identity data ──
USER_IDENTITY_FIELDS = [
    'first_name', 'middle_name', 'last_name', 'date_of_birth', 'gender',
    'state', 'district', 'village', 'pincode', 'country',
    'id_type', 'id_number', 'id_document_url', 'id_verified',
    'bank_name', 'bank_account_number', 'ifsc_code', 'bank_verified',
    'photo_url', 'education_level', 'preferred_language', 'blank_check_url'
]


def sync_identity_to_user(db: Session, user_id: int, profile_data: dict):
    """
    Write shared identity/KYC fields from any role profile registration
    back to the master User table.

    This is the critical piece for cross-role pre-fill:
        User registers as Transporter → identity written to User table
        User switches to Farmer → FarmerProfileForm reads from authUser → pre-filled ✓

    Call this at the END of every role's register/create endpoint.
    """
    from app.models.user import User

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        logger.warning(f"[IDENTITY-SYNC] User {user_id} not found, skipping sync.")
        return

    synced_fields = []
    for field in USER_IDENTITY_FIELDS:
        new_value = profile_data.get(field)
        if new_value is None or new_value == '':
            continue  # Don't overwrite with empty values
        current_value = getattr(user, field, None)
        if not current_value:  # Only fill if User field is currently empty
            if hasattr(user, field):
                setattr(user, field, new_value)
                synced_fields.append(field)

    if synced_fields:
        db.add(user)
        db.flush()  # Don't commit — caller controls transaction
        logger.info(
            f"[IDENTITY-SYNC] user_id={user_id} | "
            f"synced to User table: {synced_fields}"
        )
