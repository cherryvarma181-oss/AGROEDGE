"""rename_auction_start_time_to_scheduled_start_time_and_add_scheduled_status

Revision ID: 61e8b6631195
Revises: 2984f0170d05
Create Date: 2026-04-20 15:15:17.035009

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '61e8b6631195'
down_revision: Union[str, Sequence[str], None] = '2984f0170d05'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Rename auction_start_time to scheduled_start_time
    op.alter_column('listings', 'auction_start_time', new_column_name='scheduled_start_time')


def downgrade() -> None:
    # Rename scheduled_start_time back to auction_start_time
    op.alter_column('listings', 'scheduled_start_time', new_column_name='auction_start_time')
