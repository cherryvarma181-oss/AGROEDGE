import asyncio
import json
import logging
from app.core.config import settings

try:
    import asyncpg
except ImportError:
    asyncpg = None

logger = logging.getLogger(__name__)

class PostgresPubSub:
    def __init__(self):
        self.pool = None
        self.listener_connection = None
        self._callbacks = []

    async def connect(self):
        if asyncpg is None:
            logger.warning("asyncpg is not installed. PubSub will not work.")
            return

        # Need to format URL if it uses postgresql:// instead of postgres://
        db_url = settings.DATABASE_URL
        if db_url.startswith("postgres://"):
            db_url = db_url.replace("postgres://", "postgresql://", 1)

        try:
            self.pool = await asyncpg.create_pool(
                db_url,
                min_size=1,
                max_size=5
            )
            # Create a dedicated connection for listening
            self.listener_connection = await self.pool.acquire()
            await self.listener_connection.add_listener('vaman_events', self._on_event)
            logger.info("Connected to PostgreSQL Pub/Sub on channel 'vaman_events'")
        except Exception as e:
            logger.error(f"Failed to connect to PostgreSQL Pub/Sub: {e}")

    async def disconnect(self):
        if self.listener_connection and self.pool:
            try:
                await self.listener_connection.remove_listener('vaman_events', self._on_event)
                await self.pool.release(self.listener_connection)
                self.listener_connection = None
                await self.pool.close()
            except Exception as e:
                logger.error(f"Error disconnecting Postgres PubSub: {e}")

    def subscribe(self, callback):
        """Register an async callback to handle incoming messages."""
        self._callbacks.append(callback)

    def _on_event(self, connection, pid, channel, payload):
        """Called by asyncpg when a NOTIFY is received."""
        try:
            data = json.loads(payload)
            for cb in self._callbacks:
                asyncio.create_task(cb(data))
        except Exception as e:
            logger.error(f"Error handling PubSub payload: {e}")

    async def publish(self, payload: dict):
        """Publish a message to all listeners (including other workers/processes)."""
        if not self.pool:
            # Fallback if not connected: just process locally
            for cb in self._callbacks:
                asyncio.create_task(cb(payload))
            return
            
        try:
            payload_str = json.dumps(payload)
            async with self.pool.acquire() as conn:
                await conn.execute("SELECT pg_notify('vaman_events', $1)", payload_str)
        except Exception as e:
            logger.error(f"Failed to publish to Postgres Pub/Sub: {e}")

pubsub = PostgresPubSub()
