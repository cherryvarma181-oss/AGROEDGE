"""add buy_now_price to listings

Revision ID: 546e5001b00b
Revises: bc053067c1d7
Create Date: 2026-04-24 17:44:58.831417

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '546e5001b00b'
down_revision: Union[str, Sequence[str], None] = 'bc053067c1d7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('listings', sa.Column('buy_now_price', sa.Numeric(precision=12, scale=2), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('listings', 'buy_now_price')
