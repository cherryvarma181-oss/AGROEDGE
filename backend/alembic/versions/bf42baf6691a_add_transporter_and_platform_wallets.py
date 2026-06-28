"""add_transporter_and_platform_wallets

Revision ID: bf42baf6691a
Revises: 85c78c7b0ee1
Create Date: 2026-04-03 21:21:41.030483

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'bf42baf6691a'
down_revision: Union[str, Sequence[str], None] = '85c78c7b0ee1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)
    tables = inspector.get_table_names()

    if 'transporter_wallets' not in tables:
        op.create_table('transporter_wallets',
            sa.Column('id', sa.UUID(), nullable=False),
            sa.Column('transporter_id', sa.Integer(), nullable=False),
            sa.Column('balance', sa.DECIMAL(precision=12, scale=2), nullable=True),
            sa.Column('total_earned', sa.DECIMAL(precision=12, scale=2), nullable=True),
            sa.Column('total_withdrawn', sa.DECIMAL(precision=12, scale=2), nullable=True),
            sa.Column('withdrawable', sa.Boolean(), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=True),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
            sa.ForeignKeyConstraint(['transporter_id'], ['transporter_profiles.id'], ),
            sa.PrimaryKeyConstraint('id'),
            sa.UniqueConstraint('transporter_id')
        )
    
    if 'platform_wallets' not in tables:
        op.create_table('platform_wallets',
            sa.Column('id', sa.UUID(), nullable=False),
            sa.Column('balance', sa.DECIMAL(precision=12, scale=2), nullable=True),
            sa.Column('total_commissions', sa.DECIMAL(precision=12, scale=2), nullable=True),
            sa.Column('total_margins', sa.DECIMAL(precision=12, scale=2), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=True),
            sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
            sa.PrimaryKeyConstraint('id')
        )

    # Add columns to wallet_transactions if they don't exist
    wt_columns = [c['name'] for c in inspector.get_columns('wallet_transactions')]
    if 'transporter_wallet_id' not in wt_columns:
        op.add_column('wallet_transactions', sa.Column('transporter_wallet_id', sa.UUID(), nullable=True))
        op.create_foreign_key(None, 'wallet_transactions', 'transporter_wallets', ['transporter_wallet_id'], ['id'])
        
    if 'platform_wallet_id' not in wt_columns:
        op.add_column('wallet_transactions', sa.Column('platform_wallet_id', sa.UUID(), nullable=True))
        op.create_foreign_key(None, 'wallet_transactions', 'platform_wallets', ['platform_wallet_id'], ['id'])

def downgrade() -> None:
    pass
