from typing import Dict, List
import asyncio
from fastapi import WebSocket

class ConnectionManager:
    def __init__(self):
        # Maps listing_id to a list of connected WebSockets
        self.active_connections: Dict[str, List[WebSocket]] = {}
        # Maps user_id to a list of connected WebSockets (for notifications)
        self.user_connections: Dict[str, List[WebSocket]] = {}
        # Maps trip_id to a list of connected WebSockets (for live tracking)
        self.trip_connections: Dict[str, List[WebSocket]] = {}
        self.loop = None
        
        try:
            # Try to get existing loop, but don't fail if not found yet
            self.loop = asyncio.get_event_loop()
        except Exception:
            pass
            
        # Register pubsub callback
        from app.core.pubsub import pubsub
        pubsub.subscribe(self._handle_pubsub_message)

    async def _handle_pubsub_message(self, data: dict):
        """Handle incoming messages from Postgres Pub/Sub and route them locally."""
        target_type = data.get('target_type')
        target_id = data.get('target_id')
        message = data.get('message')

        if target_type == 'user' and target_id:
            if str(target_id) in self.user_connections:
                for connection in self.user_connections[str(target_id)]:
                    try:
                        await connection.send_json(message)
                    except Exception:
                        pass
        elif target_type == 'all_users':
            for user_id, connections in self.user_connections.items():
                for connection in connections:
                    try:
                        await connection.send_json(message)
                    except Exception:
                        pass
        elif target_type == 'trip' and target_id:
            if str(target_id) in self.trip_connections:
                for connection in self.trip_connections[str(target_id)]:
                    try:
                        await connection.send_json(message)
                    except Exception:
                        pass
        elif target_type == 'listing' and target_id:
            if str(target_id) in self.active_connections:
                for connection in self.active_connections[str(target_id)]:
                    try:
                        await connection.send_json(message)
                    except Exception:
                        pass
        elif target_type == 'room' and target_id:
            if str(target_id) in self.active_connections:
                for connection in self.active_connections[str(target_id)]:
                    try:
                        await connection.send_json(message)
                    except Exception:
                        pass

    def set_loop(self, loop: asyncio.AbstractEventLoop):
        """Explicitly set the event loop for background broadcasts."""
        self.loop = loop

    async def connect(self, websocket: WebSocket, listing_id: str):
        await websocket.accept()
        if listing_id not in self.active_connections:
            self.active_connections[listing_id] = []
        self.active_connections[listing_id].append(websocket)

    async def connect_user(self, websocket: WebSocket, user_id: str):
        await websocket.accept()
        if user_id not in self.user_connections:
            self.user_connections[user_id] = []
        self.user_connections[user_id].append(websocket)

    def disconnect(self, websocket: WebSocket, listing_id: str):
        if listing_id in self.active_connections:
            self.active_connections[listing_id].remove(websocket)
            if not self.active_connections[listing_id]:
                del self.active_connections[listing_id]

    def disconnect_user(self, websocket: WebSocket, user_id: str):
        if user_id in self.user_connections:
            self.user_connections[user_id].remove(websocket)
            if not self.user_connections[user_id]:
                del self.user_connections[user_id]

    async def broadcast_to_listing(self, message: dict, listing_id: str):
        from app.core.pubsub import pubsub
        await pubsub.publish({
            'target_type': 'listing',
            'target_id': str(listing_id),
            'message': message
        })

    async def broadcast_to_room(self, room_id: str, message: dict):
        from app.core.pubsub import pubsub
        await pubsub.publish({
            'target_type': 'room',
            'target_id': str(room_id),
            'message': message
        })

    async def send_to_user(self, message: dict, user_id: str):
        from app.core.pubsub import pubsub
        await pubsub.publish({
            'target_type': 'user',
            'target_id': str(user_id),
            'message': message
        })

    async def broadcast_to_all_users(self, message: dict):
        from app.core.pubsub import pubsub
        await pubsub.publish({
            'target_type': 'all_users',
            'message': message
        })

    async def connect_trip(self, websocket: WebSocket, trip_id: str):
        await websocket.accept()
        if str(trip_id) not in self.trip_connections:
            self.trip_connections[str(trip_id)] = []
        self.trip_connections[str(trip_id)].append(websocket)

    def disconnect_trip(self, websocket: WebSocket, trip_id: str):
        if str(trip_id) in self.trip_connections:
            self.trip_connections[str(trip_id)].remove(websocket)
            if not self.trip_connections[str(trip_id)]:
                del self.trip_connections[str(trip_id)]

    async def broadcast_to_trip(self, message: dict, trip_id: str):
        from app.core.pubsub import pubsub
        await pubsub.publish({
            'target_type': 'trip',
            'target_id': str(trip_id),
            'message': message
        })

manager = ConnectionManager()
