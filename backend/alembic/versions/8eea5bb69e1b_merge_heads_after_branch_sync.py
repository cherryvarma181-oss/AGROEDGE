"""merge heads after branch sync

Revision ID: 8eea5bb69e1b
Revises: 2fe297f0a499, 546e5001b00b
Create Date: 2026-04-25 13:37:08.829385

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8eea5bb69e1b'
down_revision: Union[str, Sequence[str], None] = ('2fe297f0a499', '546e5001b00b')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
