import logging
import os
import json
import urllib.parse
import urllib.request
import urllib.error
import asyncio
from typing import Dict, Any, List, Optional
import pandas as pd
import aiohttp

# A minimal Config class to avoid import errors
class Config:
    GEOCODE_RATE_LIMIT_PER_SECOND = 1

logger = logging.getLogger(__name__)

class GeoCoding:
    """
    Class for geocoding locations from a text input using an external service.
    This version does not use a cache and saves the results to a static CSV file.
    """

    def __init__(self, api_key: Optional[str] = None):
        """
        Initializes the GeoCoding service.
        """
        self.api_key = os.getenv('GEOCODE_API_KEY')
        self._rate_limit_delay = 1 / Config.GEOCODE_RATE_LIMIT_PER_SECOND

    async def geocode_locations(self, locations: Dict[str, Dict[str, Any]]):
        """
        Orchestrates the geocoding process for a set of locations.
        """
        if not locations:
            logger.info("No locations to geocode.")
            return

        geocoding_tasks = []
        for loc_id, loc_data in locations.items():
            geocoding_tasks.append(self._geocode_location_async(loc_id, loc_data))

        logger.info(f"Geocoding {len(geocoding_tasks)} locations...")
        await asyncio.gather(*geocoding_tasks)
        logger.info("Finished geocoding locations.")

    async def _geocode_location_async(self, loc_id: str, loc_data: Dict[str, Any]):
        """
        Asynchronously geocodes a single location.
        """
        location_name = loc_data.get('locationName')
        if not location_name or not self.api_key:
            logger.warning("Location name or API key is missing. Skipping geocoding.")
            loc_data.update({'lat': 0.0, 'lon': 0.0})
            return

        logger.info(f"Geocoding '{location_name}' (ID: {loc_id})...")

        # Use asyncio.to_thread to run the blocking API call without blocking the event loop
        lat, lon = await asyncio.to_thread(self._geocode_location_blocking, location_name)

        if lat is not None and lon is not None:
            loc_data.update({'lat': lat, 'lon': lon})
            logger.info(f"Geocoded '{location_name}' (ID: {loc_id}): Lat={lat}, Lon={lon}")
        else:
            loc_data.update({'lat': 0.0, 'lon': 0.0}) # Set to 0 on failure
            logger.warning(f"Failed to geocode '{location_name}' (ID: {loc_id}).")

        # Enforce the rate limit delay
        await asyncio.sleep(self._rate_limit_delay)


    def _geocode_location_blocking(self, location_name: str) -> (Optional[float], Optional[float]):
        """
        Performs a blocking geocoding API call.
        """
        encoded_address = urllib.parse.quote_plus(location_name)
        geocode_url = f"{os.getenv('GEOCODE_BASE_URL')}{encoded_address}&api_key={self.api_key}"

        try:
            with urllib.request.urlopen(geocode_url, timeout=10) as response:
                response_data = response.read().decode('utf-8')
                data = json.loads(response_data)

            if data and isinstance(data, list) and len(data) > 0:
                first_result = data[0]
                if 'lat' in first_result and 'lon' in first_result:
                    lat = float(first_result['lat'])
                    lon = float(first_result['lon'])
                    return lat, lon

            logger.info(f"No results found for '{location_name}'.")
            return None, None

        except urllib.error.HTTPError as e:
            logger.error(f"HTTP error during geocoding for '{location_name}': {e}")
            return None, None
        except Exception as e:
            logger.error(f"An unexpected error occurred during geocoding '{location_name}': {e}")
            return None, None
