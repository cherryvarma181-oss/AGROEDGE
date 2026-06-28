"""consolidate_identity_to_users

Revision ID: 27a49a8e93bd
Revises: 8356adff7d2a
Create Date: 2026-06-20 02:01:18.629282

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '27a49a8e93bd'
down_revision: Union[str, Sequence[str], None] = '8356adff7d2a'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. ADD NEW COLUMNS TO users TABLE
    op.add_column('users', sa.Column('first_name', sa.String(), nullable=True))
    op.add_column('users', sa.Column('middle_name', sa.String(), nullable=True))
    op.add_column('users', sa.Column('last_name', sa.String(), nullable=True))
    op.add_column('users', sa.Column('gender', sa.String(), nullable=True))
    op.add_column('users', sa.Column('date_of_birth', sa.DateTime(), nullable=True))
    
    op.add_column('users', sa.Column('country', sa.String(), server_default="India", nullable=True))
    op.add_column('users', sa.Column('state', sa.String(), nullable=True))
    op.add_column('users', sa.Column('district', sa.String(), nullable=True))
    op.add_column('users', sa.Column('village', sa.String(), nullable=True))
    op.add_column('users', sa.Column('city', sa.String(), nullable=True))
    op.add_column('users', sa.Column('pincode', sa.String(), nullable=True))
    op.add_column('users', sa.Column('address', sa.String(), nullable=True))
    
    op.add_column('users', sa.Column('photo_url', sa.String(), nullable=True))
    op.add_column('users', sa.Column('id_type', sa.String(), nullable=True))
    op.add_column('users', sa.Column('id_number', sa.String(), nullable=True))
    op.add_column('users', sa.Column('id_document_url', sa.String(), nullable=True))
    op.add_column('users', sa.Column('id_verified', sa.Boolean(), server_default='false'))
    
    op.add_column('users', sa.Column('razorpay_account_id', sa.String(), nullable=True))
    op.add_column('users', sa.Column('bank_account_number', sa.String(), nullable=True))
    op.add_column('users', sa.Column('ifsc_code', sa.String(), nullable=True))
    op.add_column('users', sa.Column('bank_name', sa.String(), nullable=True))
    op.add_column('users', sa.Column('bank_verified', sa.Boolean(), server_default='false'))
    op.add_column('users', sa.Column('payout_enabled', sa.Boolean(), server_default='false'))
    
    op.add_column('users', sa.Column('education_level', sa.String(), nullable=True))
    op.add_column('users', sa.Column('preferred_language', sa.String(), nullable=True))

    # 2. MIGRATE DATA
    op.execute("""
        UPDATE users
        SET 
            first_name = COALESCE(f.first_name, s.first_name, b.first_name, t.first_name),
            middle_name = COALESCE(f.middle_name, s.middle_name, b.middle_name, t.middle_name),
            last_name = COALESCE(f.last_name, s.last_name, b.last_name, t.last_name),
            gender = COALESCE(f.gender, s.gender, b.gender, t.gender),
            date_of_birth = COALESCE(f.date_of_birth, s.date_of_birth, b.date_of_birth, t.date_of_birth),
            country = COALESCE(f.country, s.country, b.country),
            state = COALESCE(f.state, s.state, b.state, t.state),
            district = COALESCE(f.district, s.district, b.district, t.district),
            village = COALESCE(f.village, s.village, b.village, t.village),
            city = COALESCE(b.city, NULL),
            pincode = COALESCE(f.pincode, s.pincode, b.pincode),
            address = COALESCE(b.address, NULL),
            photo_url = COALESCE(f.photo_url, s.photo_url, b.photo_url, t.face_photo_url),
            id_type = COALESCE(f.id_type, s.id_type, b.id_type),
            id_number = COALESCE(f.id_number, s.id_number, b.id_number),
            id_document_url = COALESCE(f.id_document_url, s.id_document_url, b.id_document_url),
            id_verified = COALESCE(f.id_verified, s.id_verified, b.id_verified, t.is_verified, false),
            razorpay_account_id = COALESCE(f.razorpay_account_id, t.razorpay_account_id),
            bank_account_number = COALESCE(f.bank_account_number, s.bank_account_number, b.bank_account_number, t.bank_account_number),
            ifsc_code = COALESCE(f.ifsc_code, s.ifsc_code, b.ifsc_code, t.ifsc_code),
            bank_name = COALESCE(f.bank_name, s.bank_name, b.bank_name, t.bank_name),
            bank_verified = COALESCE(f.bank_verified, s.bank_verified, b.bank_verified, t.bank_verified, false),
            payout_enabled = COALESCE(f.payout_enabled, s.payout_enabled, b.payout_enabled, t.payout_enabled, false),
            education_level = COALESCE(f.education_level, s.education_level, b.education_level),
            preferred_language = COALESCE(f.preferred_language, s.preferred_language, b.preferred_language)
        FROM (SELECT id FROM users) as u_inner
        LEFT JOIN farmers f ON u_inner.id = f.user_id
        LEFT JOIN sellers s ON u_inner.id = s.user_id
        LEFT JOIN buyers b ON u_inner.id = b.user_id
        LEFT JOIN transporter_profiles t ON u_inner.id = t.user_id
        WHERE users.id = u_inner.id;
    """)
    
    op.execute("""
        UPDATE users
        SET mobile_number = COALESCE(f.mobile_number, s.mobile_number, b.mobile_number)
        FROM (SELECT id FROM users WHERE mobile_number IS NULL) as u_inner
        LEFT JOIN farmers f ON u_inner.id = f.user_id
        LEFT JOIN sellers s ON u_inner.id = s.user_id
        LEFT JOIN buyers b ON u_inner.id = b.user_id
        WHERE users.id = u_inner.id;
    """)

    # 3. DROP REDUNDANT COLUMNS FROM PROFILES
    tables_to_drop = {
        'farmers': [
            'first_name', 'middle_name', 'last_name', 'gender', 'mobile_number', 'date_of_birth',
            'country', 'state', 'district', 'village', 'pincode',
            'photo_url', 'id_type', 'id_number', 'id_document_url', 'id_verified',
            'razorpay_account_id', 'bank_account_number', 'ifsc_code', 'bank_name', 'bank_verified', 'payout_enabled',
            'education_level', 'preferred_language'
        ],
        'sellers': [
            'first_name', 'middle_name', 'last_name', 'gender', 'mobile_number', 'date_of_birth',
            'country', 'state', 'district', 'village', 'pincode',
            'photo_url', 'id_type', 'id_number', 'id_document_url', 'id_verified',
            'bank_account_number', 'ifsc_code', 'bank_name', 'bank_verified', 'payout_enabled',
            'education_level', 'preferred_language'
        ],
        'buyers': [
            'first_name', 'middle_name', 'last_name', 'gender', 'mobile_number', 'date_of_birth',
            'country', 'state', 'district', 'village', 'city', 'pincode', 'address',
            'photo_url', 'id_type', 'id_number', 'id_document_url', 'id_verified',
            'bank_account_number', 'ifsc_code', 'bank_name', 'bank_verified', 'payout_enabled',
            'education_level', 'preferred_language'
        ],
        'transporter_profiles': [
            'first_name', 'middle_name', 'last_name', 'gender', 'date_of_birth',
            'state', 'district', 'village',
            'face_photo_url', 'is_verified',
            'razorpay_account_id', 'bank_account_number', 'ifsc_code', 'bank_name', 'bank_verified', 'payout_enabled'
        ]
    }
    
    for table, columns in tables_to_drop.items():
        for col in columns:
            op.drop_column(table, col)

def downgrade() -> None:
    pass
