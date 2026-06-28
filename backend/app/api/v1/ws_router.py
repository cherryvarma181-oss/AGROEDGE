from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.core.sockets import manager

router = APIRouter()

@router.websocket("/notifications/{user_id}")
async def websocket_notifications(websocket: WebSocket, user_id: str):
    print(f"WebSocket: Attempting connection for user {user_id}")
    await manager.connect_user(websocket, user_id)
    print(f"WebSocket: Connected and accepted for user {user_id}")
    try:
        while True:
            # Keep connection alive, receive any client messages
            await websocket.receive_text()
    except WebSocketDisconnect:
        print(f"WebSocket: Disconnected for user {user_id}")
    except Exception as e:
        import traceback
        print(f"WebSocket error for user {user_id}: {str(e)}")
        traceback.print_exc()
    finally:
        try:
            manager.disconnect_user(websocket, user_id)
        except Exception as e:
            print(f"Error disconnecting websocket user: {e}")
        print(f"WebSocket: Connection cleaned up for user {user_id}")

@router.websocket("/listings/{listing_id}")
async def websocket_listing(websocket: WebSocket, listing_id: str):
    print(f"WebSocket: Listing tracking started for {listing_id}")
    await manager.connect(websocket, listing_id)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        print(f"WebSocket: Listing tracking disconnected for {listing_id}")
    except Exception as e:
        print(f"WebSocket: Listing tracking error for {listing_id}: {str(e)}")
    finally:
        try:
            manager.disconnect(websocket, listing_id)
        except Exception as e:
            print(f"Error disconnecting websocket listing: {e}")
        print(f"WebSocket: Listing tracking cleaned up for {listing_id}")

@router.websocket("/trip/{trip_id}")
async def websocket_trip_tracking(websocket: WebSocket, trip_id: str):
    print(f"WebSocket: Trip tracking started for {trip_id}")
    await manager.connect_trip(websocket, trip_id)
    try:
        while True:
            data = await websocket.receive_json()
            if data.get("type") == "LOCATION_UPDATE":
                await manager.broadcast_to_trip({
                    "type": "LOCATION_UPDATE",
                    "payload": data.get("payload")
                }, trip_id)
    except WebSocketDisconnect:
        print(f"WebSocket: Trip tracking disconnected for {trip_id}")
    except Exception as e:
        print(f"WebSocket: Trip tracking error for {trip_id}: {str(e)}")
    finally:
        try:
            manager.disconnect_trip(websocket, trip_id)
        except Exception as e:
            print(f"Error disconnecting websocket trip: {e}")
        print(f"WebSocket: Trip tracking cleaned up for {trip_id}")
