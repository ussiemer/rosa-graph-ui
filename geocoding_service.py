import logging
import os
import json
import urllib.parse
import urllib.request
import urllib.error
import asyncio
from typing import Dict, Any, List, Optional
from config import Config

logger = logging.getLogger(__name__)

class GeoCoding:
    """
    Class for Geocoding locations from text input using an external service.
    """

    def __init__(self, api_key: Optional[str] = None, cache_dir: str = Config.CACHE_DIR):
        """
        Initializes the GeoCoding service.
        """
        self.api_key = api_key if api_key is not None else Config.GEOCODE_API_KEY
        self.cache_dir = cache_dir
        os.makedirs(self.cache_dir, exist_ok=True)
        self.location_content_map: Dict[str, set] = {}

        # Corrected: Use a Semaphore to limit concurrency to 1,
        # and a sleep delay to enforce the rate limit.
        self._semaphore = asyncio.Semaphore(1)
        self._rate_limit_delay = 60 / Config.GEOCODE_RATE_LIMIT_PER_SECOND

    async def get_locations_for_nodes(self, nodes: Dict[str, Dict[str, Any]]):
        """
        Orchestrates the geocoding process for a set of nodes.
        """
        locations_to_process_ids: List[str] = [
            node_id for node_id, node_data in nodes.items()
            if node_data.get('type') == 'location'
            and ('lat' not in node_data or 'lon' not in node_data or (node_data.get('lat') == 0 and node_data.get('lon') == 0))
            and not node_data.get('name', '').startswith(('http', 't.me'))
        ]

        if not locations_to_process_ids:
            logger.info("No new locations to geocode.")
            return

        logger.info(f"Found {len(locations_to_process_ids)} locations to check/geocode.")

        geocoding_tasks = []
        for node_id in locations_to_process_ids:
            node_data = nodes[node_id]
            cached_data = await self._load_from_cache(node_id, node_data['name'])

            if cached_data and 'lat' in cached_data and 'lon' in cached_data:
                node_data.update(cached_data)
                logger.info(f"Loaded '{node_data['name']}' (ID: {node_id}) from cache: Lat={cached_data['lat']}, Lon={cached_data['lon']}")
            else:
                geocoding_tasks.append(self._geocode_location_async(node_id, node_data))

        if not geocoding_tasks:
            logger.info("All potential locations were found in cache. No geocoding needed.")
            return

        logger.info(f"Geocoding {len(geocoding_tasks)} uncached locations...")
        await asyncio.gather(*geocoding_tasks)
        logger.info("Finished processing locations.")

    async def _geocode_location_async(self, node_id: str, node_data: Dict[str, Any]):
        """
        Asynchronously geocodes a single location node by running a blocking call in a separate thread,
        respecting the API rate limit.
        """
        location_name = node_data.get('name')
        if not location_name or not self.api_key:
            logger.warning("Location name or API key is missing. Skipping geocoding.")
            return

        # Acquire the semaphore to ensure only one request runs at a time
        async with self._semaphore:
            logger.info(f"Geocoding '{location_name}' (ID: {node_id})...")

            # Use asyncio.to_thread to run the blocking API call without blocking the event loop
            lat, lon = await asyncio.to_thread(self._geocode_location_blocking, location_name)

            if lat is not None and lon is not None:
                node_data.update({'lat': lat, 'lon': lon})
                await self._save_to_cache(node_id, {'lat': lat, 'lon': lon})
                logger.info(f"Geocoded '{location_name}' (ID: {node_id}): Lat={lat}, Lon={lon}")
            else:
                self._revert_node_type(node_data)
                await self._save_to_cache(node_id, {'lat': 0, 'lon': 0}) # Cache a failed attempt

            # Enforce the rate limit delay
            await asyncio.sleep(self._rate_limit_delay)

    def _geocode_location_blocking(self, location_name: str) -> (Optional[float], Optional[float]):
        """
        Performs a blocking geocoding API call.
        """
        encoded_address = urllib.parse.quote_plus(location_name)
        geocode_url = f"{Config.GEOCODE_BASE_URL}{encoded_address}&api_key={self.api_key}"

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

    def _revert_node_type(self, node_data: Dict[str, Any]):
        """Reverts a node's type to 'keyword' if geocoding failed."""
        node_data['type'] = 'keyword'
        node_data.pop('lat', None)
        node_data.pop('lon', None)
        node_data['color'] = Config.NODE_COLORS['default']
        node_data['size'] = 14
        logger.info(f"Node '{node_data.get('name')}' reverted to 'keyword' type.")

    async def _load_from_cache(self, node_id: str, location_name: str) -> Optional[Dict[str, Any]]:
        """
        Loads location data from the cache.
        """
        safe_node_id = node_id.replace('/', '_').replace(':', '_')
        cache_filepath = os.path.join(self.cache_dir, f"{safe_node_id}.json")

        if not os.path.exists(cache_filepath):
            return None

        try:
            with open(cache_filepath, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception as e:
            logger.error(f"Error reading cache for '{location_name}' (ID: {node_id}): {e}")
            return None

    async def _save_to_cache(self, node_id: str, data: Dict[str, Any]):
        """
        Saves location data to the cache.
        """
        if 'lat' not in data or 'lon' not in data:
            logger.warning(f"Skipping cache for '{node_id}' as no valid lat/lon data is present.")
            return

        safe_node_id = node_id.replace('/', '_').replace(':', '_')
        cache_filepath = os.path.join(self.cache_dir, f"{safe_node_id}.json")

        try:
            with open(cache_filepath, 'w', encoding='utf-8') as f:
                json.dump(data, f)
            logger.info(f"Cached location for '{node_id}' to '{cache_filepath}'")
        except Exception as e:
            logger.error(f"Error writing cache for '{node_id}': {e}")
