import httpx
from typing import Optional, Tuple
from app.core.config import settings

class GeocodingService:
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or settings.GOOGLE_MAPS_API_KEY
        self.base_url = "https://maps.googleapis.com/maps/api/geocode/json"

    def get_coordinates(self, address: str) -> Tuple[Optional[float], Optional[float]]:
        """
        Synchronously resolve an address to lat/lng.
        Used by backend utilities where async is not available or convenient.
        """
        if not self.api_key or not address or address == "N/A":
            return None, None
        
        try:
            # Note: Using httpx.get for sync call
            with httpx.Client(timeout=5.0) as client:
                params = {
                    "address": address,
                    "key": self.api_key
                }
                response = client.get(self.base_url, params=params)
                data = response.json()
                
                if data.get("status") == "OK":
                    location = data["results"][0]["geometry"]["location"]
                    return float(location["lat"]), float(location["lng"])
                elif data.get("status") == "REQUEST_DENIED":
                    print(f"Geocoding Error: {data.get('error_message', 'Request Denied')}")
        except Exception as e:
            print(f"Geocoding Exception: {e}")
        
        return None, None

    async def get_coordinates_async(self, address: str) -> Tuple[Optional[float], Optional[float]]:
        """
        Asynchronously resolve an address to lat/lng.
        """
        if not self.api_key or not address or address == "N/A":
            return None, None

        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                params = {
                    "address": address,
                    "key": self.api_key
                }
                response = await client.get(self.base_url, params=params)
                data = response.json()

                if data.get("status") == "OK":
                    location = data["results"][0]["geometry"]["location"]
                    return float(location["lat"]), float(location["lng"])
        except Exception as e:
            print(f"Geocoding Async Exception: {e}")

        return None, None

geocoding_service = GeocodingService()
