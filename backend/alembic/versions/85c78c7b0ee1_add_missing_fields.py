
"""Add missing columns to sellers and farmers tables.

Revision ID: add_missing_seller_and_farmer_fields
Revises: de0eb963b5ed
Create Date: 2026-04-02 20:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '85c78c7b0ee1'
down_revision = 'de0eb963b5ed'
branch_labels = None
depends_on = None

def upgrade() -> None:
    # Adding missing columns to 'sellers' table if they don't exist
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    
    # Sellers Table
    seller_columns = [c['name'] for c in inspector.get_columns('sellers')]
    if 'bank_account_number' not in seller_columns:
        op.add_column('sellers', sa.Column('bank_account_number', sa.String(), nullable=True))
    if 'ifsc_code' not in seller_columns:
        op.add_column('sellers', sa.Column('ifsc_code', sa.String(), nullable=True))
    if 'bank_name' not in seller_columns:
        op.add_column('sellers', sa.Column('bank_name', sa.String(), nullable=True))
    if 'bank_verified' not in seller_columns:
        op.add_column('sellers', sa.Column('bank_verified', sa.Boolean(), server_default='false'))
    if 'payout_enabled' not in seller_columns:
        op.add_column('sellers', sa.Column('payout_enabled', sa.Boolean(), server_default='false'))
    if 'rejection_reason' not in seller_columns:
        op.add_column('sellers', sa.Column('rejection_reason', sa.String(), nullable=True))
    if 'face_confidence' not in seller_columns:
        op.add_column('sellers', sa.Column('face_confidence', sa.String(), nullable=True))

    # Farmers Table
    farmer_columns = [c['name'] for c in inspector.get_columns('farmers')]
    if 'bank_account_number' not in farmer_columns:
        op.add_column('farmers', sa.Column('bank_account_number', sa.String(), nullable=True))
    if 'ifsc_code' not in farmer_columns:
        op.add_column('farmers', sa.Column('ifsc_code', sa.String(), nullable=True))
    if 'bank_name' not in farmer_columns:
        op.add_column('farmers', sa.Column('bank_name', sa.String(), nullable=True))
    if 'bank_verified' not in farmer_columns:
        op.add_column('farmers', sa.Column('bank_verified', sa.Boolean(), server_default='false'))
    if 'payout_enabled' not in farmer_columns:
        op.add_column('farmers', sa.Column('payout_enabled', sa.Boolean(), server_default='false'))
    if 'rejection_reason' not in farmer_columns:
        op.add_column('farmers', sa.Column('rejection_reason', sa.String(), nullable=True))
    if 'face_confidence' not in farmer_columns:
        op.add_column('farmers', sa.Column('face_confidence', sa.String(), nullable=True))

def downgrade() -> None:
    pass
