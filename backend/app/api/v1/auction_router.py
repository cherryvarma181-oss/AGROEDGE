from fastapi import APIRouter, Depends, HTTPException, WebSocket
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List

from app.api import dependencies
from app.services.auction_service import auction_service
from app.core.sockets import manager

router = APIRouter()

@router.post("/{listing_id}/confirm-win")
def confirm_auction_win(
    listing_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Winner accepts the auction win."""
    return auction_service.confirm_win(db, listing_id, current_user.id)

@router.post("/{listing_id}/skip-current-winner")
def skip_current_winner(
    listing_id: UUID,
    db: Session = Depends(dependencies.get_db),
    current_user = Depends(dependencies.get_current_user)
):
    """Seller skips the current winner."""
    # Logic to be implemented
    pass

@router.websocket("/ws/{listing_id}")
async def websocket_endpoint(websocket: WebSocket, listing_id: str):
    """WS for auction updates."""
    await manager.connect(websocket, listing_id)
    try:
        while True:
            await websocket.receive_text()
    except:
        manager.disconnect(websocket, listing_id)
