from dotenv import load_dotenv
import asyncio
import logging
import markdown
from quart import Quart, render_template, request, jsonify, send_from_directory, abort, render_template_string, session, url_for, websocket
import os
import datetime
import frontmatter
import regex as re
import json
import collections
from collections import Counter
import random
import importlib.util
import spacy
from html import escape
from textblob import TextBlob
import urllib.request
import urllib.parse
import time
from spacy.language import Language
from spacy_langdetect import LanguageDetector

# Loading environment variables
load_dotenv()

# Logging
logger = logging.getLogger(__name__)

# --- SpaCy Language Detection Setup ---
# Create a lightweight NLP pipeline for language detection.
# The base language of this blank model doesn't strictly matter for detection.
@Language.factory("language_detector")
def create_language_detector(nlp, name):
    return LanguageDetector()

detection_nlp = spacy.blank("en")
detection_nlp.add_pipe("sentencizer")
detection_nlp.add_pipe("language_detector", last=True)
logger.info("SpaCy language detection pipeline initialized.")

# Define your mapping of detected languages to full spaCy models
# IMPORTANT: Ensure these models are downloaded (e.g., python -m spacy download en_core_web_lg)
LANG_MODEL_MAP = {
    'en': 'en_core_web_lg',
    'ru': 'ru_core_news_md',
    'de': 'de_core_news_lg',
    'pl': 'pl_core_news_md',
    'uk': 'uk_core_news_md',
    'zh': 'zh_core_news_md',
    'fr': 'fr_core_news_md',
    'es': 'es_core_news_md',
    'ro': 'ro_core_news_md',
    'it': 'it_core_news_md',
    'default': 'xx_ent_wiki_sm'
}

# Cache for loaded spaCy models to avoid redundant loading
_loaded_nlp_models = {}

def get_language_specific_nlp(lang_code):
    """
    Loads and caches a spaCy NLP model based on the detected language code.
    Returns None if the model cannot be found or is not mapped.
    """
    model_name = LANG_MODEL_MAP.get(lang_code)

    if model_name:
        if model_name not in _loaded_nlp_models:
            logger.info(f"Attempting to load spaCy model: '{model_name}' for language: '{lang_code}'...")
            try:
                _loaded_nlp_models[model_name] = spacy.load(model_name, disable=["tok2vec", "tagger", "parser", "attribute_ruler", "lemmatizer"])
                logger.info(f"Successfully loaded '{model_name}'.")
            except OSError:
                logger.error(f"Error: SpaCy model '{model_name}' not found. Please download it using: 'python -m spacy download {model_name}'")
                return None
            except Exception as e:
                logger.error(f"An unexpected error occurred while loading spaCy model '{model_name}': {e}")
                return None
        return _loaded_nlp_models[model_name]
    else:
        logger.warning(f"No specific spaCy model mapped for language code: '{lang_code}'. NER will be skipped for this text.")
        return None

# Initializing a default `nlp` for general use if needed elsewhere,
# but NER processing will use dynamically loaded models.
try:
    nlp = spacy.load("en_core_web_lg", disable=["tok2vec", "tagger", "parser", "attribute_ruler", "lemmatizer"])
    logger.info("Default SpaCy model 'en_core_web_lg' loaded successfully.")
except OSError:
    logger.warning("Default SpaCy model 'en_core_web_lg' not found. Please run: python -m spacy download en_core_web_lg")
    logger.warning("Default NLP functionality will be limited if no other models are loaded.")
    nlp = None # Set to None if the default model can't be loaded

# Init Quart
app = Quart(__name__)

# Quart configuration
app.config['TEMPLATES_AUTO_RELOAD'] = True
PAGES_FOLDER = 'text'
text_data = []

# Textblob
analyze_with_textblob = False

# Get environment variables
for key, value in os.environ.items():
    app.config[key] = value

# Sitemap base URL
BASE_URL = app.config.get('BASE_URL')

# Known keys that will be filtered out in the custom meta creation process
known_post_keys = [
    'slug', 'title', 'author', 'date', 'datetime_obj',
    'categories', 'tags', 'path', 'type', 'lastmod', 'content','description', 'image', 'image_alt'
]

nodes = {}
links = []
unique_links = set()

# Store mappings for later interconnections
keyword_content_map = collections.defaultdict(set)
tag_content_map = collections.defaultdict(set)
category_content_map = collections.defaultdict(set)
author_content_map = collections.defaultdict(set)
custom_meta_map = collections.defaultdict(set)
person_content_map = collections.defaultdict(set)
location_content_map = collections.defaultdict(set)
organization_content_map = collections.defaultdict(set)
norp_content_map = collections.defaultdict(set)

# Cache directory for geocoded locations
CACHE_DIR = os.path.join('static', 'cache', 'locations')
os.makedirs(CACHE_DIR, exist_ok=True)

# Graph cache file path (define it globally if not already)
GRAPH_CACHE_PATH = os.path.join('static', 'cache', 'graph.json')
os.makedirs(os.path.dirname(GRAPH_CACHE_PATH), exist_ok=True)

# Geocoding API configuration
GEOCODE_API_KEY = os.environ.get('GEOCODE_API_KEY')
GEOCODE_BASE_URL = "https://geocode.maps.co/search?q="
geo_locations = []
locations = []

def add_norps_as_nodes_and_links(norps, node_id, node_path):
    '''
        Add NORPS (Nationalities or religious or political groups.)
        as nodes{} and links[]

        Args:
            - norps
            - node_id ? node_name ? useless ?
            - node_path

        Returns:
            -
    '''
    for norp_name in norps:
        # Assign organization_id
        norp_id = norp_name.lower().replace(' ', '_').replace('.', '').replace(',', '')

        if norp_id not in nodes:
            nodes[norp_id] = {
                'id': norp_id,
                'name': norp_name,
                'type': 'norp',
                'color': 'purple',
                'size': 15,
                'path': node_path
            }
        link_tuple = tuple(sorted((node_id, norp_id)))
        if link_tuple not in unique_links:
            links.append({'source': node_id, 'target': norp_id, 'color': 'darkgrey'})
            unique_links.add(link_tuple)

        # Ensure organization_content_map[organization_name] is initialized as a set
        if norp_name not in norp_content_map:
            norp_content_map[norp_name] = set()
        norp_content_map[norp_name].add(node_id)

def add_organizations_as_nodes_and_links(organizations, node_id, node_path):
    '''
        Add organizations as nodes and links

        Args:
            - organizations
            - useless
            - node_path

        Returns:
            -
    '''
    for organization_name in organizations:
        # Assign organization_id
        organization_id = organization_name.lower().replace(' ', '_').replace('.', '').replace(',', '')

        if organization_id not in nodes:
            nodes[organization_id] = {
                'id': organization_id,
                'name': organization_name,
                'type': 'organization',
                'color': 'purple',
                'size': 15,
                'path': node_path
            }
        link_tuple = tuple(sorted((node_id, organization_id)))
        if link_tuple not in unique_links:
            links.append({'source': node_id, 'target': organization_id, 'color': 'darkgrey'})
            unique_links.add(link_tuple)

        # Ensure organization_content_map[organization_name] is initialized as a set
        if organization_name not in organization_content_map:
            organization_content_map[organization_name] = set()
        organization_content_map[organization_name].add(node_id)

def add_persons_as_nodes_and_links(persons, node_id, node_path):
    '''
        Add persons ad nodes and links

        Args:
            - persons
            All nodes with type person based on NER 'Person'
            - useless
            - node_path

        Returns:
            -
    '''
    # Add Persons as nodes and links
    for person_name in persons:
        # Create a unique ID for the person node (replace spaces for cleaner IDs)
        person_id = f"person_{person_name.replace(' ', '_').lower()}"
        if person_id not in nodes:
            nodes[person_id] = {
                'id': person_id,
                'name': person_name,
                'type': 'person',
                'color': 'purple',
                'size': 15,
                'path': node_path
            }
        link_tuple = tuple(sorted((node_id, person_id)))
        if link_tuple not in unique_links:
            links.append({'source': node_id, 'target': person_id, 'color': 'darkgrey'})
            unique_links.add(link_tuple)
        person_content_map[person_name].add(node_id)

def add_locations_as_nodes_and_links(locations, node_id, node_path):
    '''
        Add locations as nodes and links

        Args:
            - locations
            All locations found
    '''
    # Add Locations as nodes and links
    for location_name in locations:
        # Create a unique ID for the location node
        location_id = f"loc_{location_name.replace(' ', '_').lower()}"
        if location_id not in nodes:
            nodes[location_id] = {
                'id': location_id,
                'name': location_name,
                'type': 'location',
                'color': 'brown',
                'size': 15,
                'lat': 0,
                'lon': 0,
                'path': node_path
            }
        link_tuple = tuple(sorted((node_id, location_id)))
        if link_tuple not in unique_links:
            links.append({'source': node_id, 'target': location_id, 'color': 'darkgrey'})
            unique_links.add(link_tuple)
        location_content_map[location_name].add(node_id)

def process_content_item(item, item_type):
    '''
        Function to process text content

        Args:
            - item
            - item_type

        Returns:
            -

        ToDo:
            - word filter
            - min char
            - max char
            -

    '''

    node_id = item['title']
    node_path = item.get('path', '')


    if node_id not in nodes:
        nodes[node_id] = {
            'id': node_id,
            'name': node_id,
            'author': item.get('author'),
            'path': item['path'],
            'type': item_type,
            'color': 'blueviolet' if item_type == 'post' else 'dodgerblue',
            'size': 17.5 if item_type == 'post' else 17.5,
            'content': item.get('content', ''),
            'categories': item.get('categories', []),
            'tags': item.get('tags', []),
            'custom_meta': item.get('custom_meta', [])
        }
    else:
        logger.info(f"WARNING: Duplicate node ID '{node_id}' detected. A node is being overwritten. Ensure your content titles/names are unique.")

    # Add author node and link
    author_name = item.get('author')
    if author_name:
        author_id = f"author_{author_name}"
        if author_id not in nodes:
            nodes[author_id] = {
                'id': author_id,
                'name': author_name,
                'type': 'author',
                'color': 'darkred',
                'size': 16,
            }
        link_tuple = tuple(sorted((node_id, author_id)))
        if link_tuple not in unique_links:
            links.append({'source': node_id, 'target': author_id, 'color': 'grey'})
            unique_links.add(link_tuple)
        author_content_map[author_name].add(node_id)

    # Add categories as nodes and links
    for category_name in item.get('categories', []):
        category_id = f"cat_{category_name}"
        if category_id not in nodes:
            nodes[category_id] = {
                'id': category_id,
                'name': category_name,
                'type': 'category',
                'color': 'darkgreen',
                'size': 14
            }
        link_tuple = tuple(sorted((node_id, category_id)))
        if link_tuple not in unique_links:
            links.append({'source': node_id, 'target': category_id})
            unique_links.add(link_tuple)
        category_content_map[category_name].add(node_id)

    # Add tags as nodes and links
    item_tags = item.get('tags', [])
    if isinstance(item_tags, str):
        item_tags = [item_tags]
    for tag_name in item_tags:
        tag_id = f"tag_{tag_name}"
        if tag_id not in nodes:
            nodes[tag_id] = {
                'id': tag_id, 'name': tag_name, 'type': 'tag', 'color': 'darkmagenta', 'size': 14
            }
        link_tuple = tuple(sorted((node_id, tag_id)))
        if link_tuple not in unique_links:
            links.append({'source': node_id, 'target': tag_id})
            unique_links.add(link_tuple)
        tag_content_map[tag_name].add(node_id)

    # ANALYZE CONTENT FOR KEYWORDS
    item_content = item.get('content', '')
    if item_content:
        keywords = analyze_text_for_keywords(
            item_content
        )
        for keyword in keywords:
            keyword_id = f"kw_{keyword}"
            if keyword_id not in nodes:
                nodes[keyword_id] = {
                    'id': keyword_id, 'name': keyword, 'type': 'keyword', 'path': node_path,  'color': 'darkblue', 'size': 14
                }
            link_tuple = tuple(sorted((node_id, keyword_id)))
            if link_tuple not in unique_links:
                links.append({'source': node_id, 'target': keyword_id})
                unique_links.add(link_tuple)
            keyword_content_map[keyword].add(node_id)

    # Custom meta information
    custom_meta = item.get('custom_meta', [])
    if custom_meta:
        for field_name, field_value in custom_meta.items():
            # Ensure field_value is iterable or handle as a single string
            if not isinstance(field_value, (list, tuple, set)):
                field_values_to_process = [str(field_value)]
            else:
                field_values_to_process = [str(v) for v in field_value]

            for value in field_values_to_process:
                # Create a unique ID for the metadata node
                meta_node_id = f"meta_{field_name}_{value}"

                if meta_node_id not in nodes:
                    nodes[meta_node_id] = {
                        'id': meta_node_id,
                        'name': f"{field_name}: {value}",
                        'type': 'custom_meta',
                        'color': 'orange',
                        'size': 21,
                        'path': node_path
                    }

                # Link the content node to the custom metadata node
                link_tuple = tuple(sorted((node_id, meta_node_id)))
                if link_tuple not in unique_links:
                    links.append({'source': node_id, 'target': meta_node_id, 'color': 'lightgrey'})
                    unique_links.add(link_tuple)

                # Store mapping for potential interconnections
                # Initialize if not present, then add to the set of nodes for this custom field value
                if field_name not in custom_meta_map:
                    custom_meta_map[field_name] = collections.defaultdict(set)
                custom_meta_map[field_name][value].add(node_id)

    # Named entity recognition
    if item_content: # Ensure there's content to analyze
        # --- Language Detection and Dynamic Model Loading ---
        doc_detection = detection_nlp(item_content)
        detected_lang = doc_detection._.language['language']

        nlp_model_for_ner = get_language_specific_nlp(detected_lang)

        if nlp_model_for_ner:
            persons, locations, organizations, norps = analyze_text_for_entities(item_content, nlp_model_for_ner)
            add_persons_as_nodes_and_links(persons, node_id, node_path)
            add_locations_as_nodes_and_links(locations, node_id, node_path)
            add_organizations_as_nodes_and_links(organizations, node_id, node_path)
            add_norps_as_nodes_and_links(norps, node_id, node_path)
        else:
            logger.warning(f"Skipping NER for '{node_id}' due to no suitable SpaCy model for language '{detected_lang}'.")

def analyze_text_for_keywords(text_content, num_keywords=42):
    '''
        Extracts noun phrases from text_content, counts their frequencies,
        and returns the top 'num_keywords' most frequent noun phrases.
    '''
    if not analyze_with_textblob:
        return []
    if not text_content:
        return []

    content = TextBlob(text_content)
    noun_phrases = content.noun_phrases

    logger.info(f"All extracted noun phrases: {noun_phrases}")

    # Count the frequency of each noun phrase
    # Using Counter to get a dictionary of noun phrase frequencies
    phrase_counts = Counter(noun_phrases)

    # Get the top 'num_keywords' most common noun phrases
    # most_common() returns a list of (element, count) tuples
    top_n_phrases = phrase_counts.most_common(num_keywords)

    # We only want the phrases themselves, not their counts, for the return value
    # so we extract the first element of each tuple
    result_phrases = [phrase for phrase, count in top_n_phrases]

    logger.info(f"Top {num_keywords} noun phrases by frequency (with counts for context): {top_n_phrases}")

    return result_phrases

def analyze_text_for_entities(text, nlp_model):
    '''
        Performs NER on the given text to extract persons and locations.
        Returns two sets: (persons, locations)
        | Label       | Description                                              |
        |-------------|----------------------------------------------------------|
        | `PERSON`    | People, including fictional.                             |
        | `NORP`      | Nationalities or religious or political groups.          |
        | `FAC`       | Buildings, airports, highways, bridges, etc.             |
        | `ORG`       | Companies, agencies, institutions, etc.                  |
        | `GPE`       | Countries, cities, states.                               |
        | `LOC`       | Non-GPE locations, mountain ranges, bodies of water.     |
        | `PRODUCT`   | Objects, vehicles, foods, etc. (Not services).           |
        | `EVENT`     | Named hurricanes, battles, wars, sports events, etc.     |
        | `WORK_OF_ART`| Titles of books, songs, etc.                             |
        | `LAW`       | Named documents made into laws.                          |
        | `LANGUAGE`  | Any named language.                                      |
        | `DATE`      | Absolute or relative dates or periods.                   |
        | `TIME`      | Times smaller than a day.                                |
        | `PERCENT`   | Percentage, including "%".                               |
        | `MONEY`     | Monetary values, including unit.                         |
        | `QUANTITY`  | Measurements, as of weight or distance.                  |
        | `ORDINAL`   | "first", "second", etc.                                  |
        | `CARDINAL`  | Numerals that do not fall under another type.            |
    '''
    if nlp_model is None:
        return set(), set(), set(), set() # Return empty sets for all if no model

    doc = nlp_model(text)
    persons = set()
    locations = set()
    organizations = set()
    norps = set()

    for ent in doc.ents:
        # ent.text: The recognized text of the entity
        # ent.label_: The type of entity (e.g., PERSON, GPE, LOC)

        # Full Names / Persons
        if ent.label_ == "PERSON":
            persons.add(ent.text)
        # Organizations
        if ent.label_ == "ORG":
            organizations.add(ent.text)
        # NORPS - Nationalities or religious or political groups
        if ent.label_ == "NORP":
            norps.add(ent.text)
        # Locations (GPE = Geo-Political Entity like city, country; LOC = non-GPE location like mountain)
        elif ent.label_ in ["GPE", "LOC"]:
            locations.add(ent.text)

    return persons, locations, organizations, norps

async def cache_locations(node_id, node_data, read_only=False):
    '''
        Function to cache locations
        - Save/Load location data to/from ./static/cache/locations folder
        - Returns cached node data or None if not found/error

        Args:
            - node_id
            - node_data
            - read_only

        Returns:

    '''
    cache_filename = f"{node_id.replace('/', '_').replace(':', '_')}.json"
    cache_filepath = os.path.join(CACHE_DIR, cache_filename)

    if read_only:
        if os.path.exists(cache_filepath):
            try:
                with open(cache_filepath, 'r', encoding='utf-8') as f:
                    cached_data = json.load(f)
                    return cached_data
            except Exception as e:
                logger.info(f"Error reading cache for {node_id}: {e}")
        return None
    else:
        try:
            if 'lat' in node_data and 'lon' in node_data and (node_data['lat'] != 0 or node_data['lon'] != 0):
                with open(cache_filepath, 'w', encoding='utf-8') as f:
                    json.dump({'id': node_data['id'], 'lat': node_data['lat'], 'lon': node_data['lon']}, f)
                logger.info(f"Cached location for '{node_data.get('name', node_data['id'])}' to '{cache_filepath}'")
            else:
                logger.info(f"Skipping cache for '{node_data.get('name', node_data['id'])}' as no valid lat/lon data is present.")
            return node_data
        except Exception as e:
            logger.info(f"Error writing cache for {node_id}: {e}")
            return None

def process_location_node_sync(node_id):
    '''
        Synchronous function to process a single location node: geocodes if necessary, and updates node.
        Assumes cache check has already been performed.
        If geocoding fails, the node's type is reverted to 'keyword' and lat/lon fields are removed.
        This function will be called by `asyncio.loop.run_in_executor`.

        Args:
            - node_id

        Returns: True if an external geocoding API call was made, False otherwise.

    '''
    global nodes

    node_data = nodes.get(node_id)
    if not node_data:
        logger.info(f"Node '{node_id}' not found in global nodes dictionary. Skipping.")
        return False

    location_name = node_data['name']
    original_type = node_data['type']
    geocoding_successful = False
    geocoding_api_called = False

    # This function is now only called for items that need geocoding
    if not GEOCODE_API_KEY:
        logger.info("GEOCODE_API_KEY is not set. Skipping geocoding.")
        return False
    else:
        geocoding_api_called = True
        encoded_address = urllib.parse.quote_plus(location_name)
        geocode_url = f"{GEOCODE_BASE_URL}{encoded_address}&api_key={GEOCODE_API_KEY}"

        try:
            logger.info(f"Geocoding '{location_name}' (ID: {node_id}) using urllib...")
            with urllib.request.urlopen(geocode_url) as response:
                if response.status >= 400:
                    raise urllib.error.HTTPError(response.url, response.status, f"HTTP Error: {response.status}", response.headers, None)

                data = json.loads(response.read().decode('utf-8'))

                if data and isinstance(data, list) and len(data) > 0:
                    first_result = data[0]
                    if 'lat' in first_result and 'lon' in first_result:
                        lat = float(first_result['lat'])
                        lon = float(first_result['lon'])

                        nodes[node_id].update({'lat': lat, 'lon': lon})
                        logger.info(f"Geocoded '{location_name}' (ID: {node_id}): Lat={lat}, Lon={lon}")
                        # Cache the newly geocoded item
                        asyncio.run(cache_locations(node_id, nodes[node_id]))
                        geocoding_successful = True
                    else:
                        logger.info(f"Could not find 'lat' or 'lon' in the first result for '{location_name}' (ID: {node_id}).")
                else:
                    logger.info(f"No results found for '{location_name}' (ID: {node_id}) from geocoding API.")

        except urllib.error.HTTPError as e:
            logger.info(f"HTTP error during geocoding '{location_name}' (ID: {node_id}): {e.code} - {e.reason}")
        except urllib.error.URLError as e:
            logger.info(f"Network error during geocoding '{location_name}' (ID: {node_id}): {e.reason}")
        except Exception as e:
            logger.error(f"An unexpected error occurred during geocoding '{location_name}' (ID: {node_id}): {e}")

    # --- Reversion Logic ---
    if not geocoding_successful and original_type == 'location':
        logger.info(f"Geocoding failed for '{location_name}' (ID: {node_id}). Reverting type to 'keyword' and removing lat/lon.")
        nodes[node_id]['type'] = 'keyword'
        if 'lat' in nodes[node_id]:
            del nodes[node_id]['lat']
        if 'lon' in nodes[node_id]:
            del nodes[node_id]['lon']
        nodes[node_id]['color'] = 'darkblue'
        nodes[node_id]['size'] = 14

    return geocoding_api_called # Return if geocoding API was actually called

async def get_locations_for_nodes():
    '''
        Get locations from geocode api

        - Get locations from nodes
        - Check if cached (preliminary asynchronous check)
        - Get lat and lon from geocode api (if not cached)
        - Applies a 2-second delay between *initiating* each geocoding task that hits the API.
        - Write lat and lon to node (if not cached)

        Args:

        Returns:

    '''
    global loop
    global nodes
    locations_to_process_ids = []

    logger.info(nodes)

    for node_id, node_data in nodes.items():
        if node_data['type'] == 'location' and ('lat' not in node_data or 'lon' not in node_data or (node_data['lat'] == 0 and node_data['lon'] == 0)):
            if not node_data['name'].startswith('http') or not node_data['name'].startswith('t.me'):
                locations_to_process_ids.append(node_id)

    if not locations_to_process_ids:
        logger.info("No new locations to geocode.")
        return

    logger.info(f"Found {len(locations_to_process_ids)} locations to check/geocode.")

    # 1. First, concurrently check the cache for all identified potential locations
    cache_check_tasks = []
    for node_id in locations_to_process_ids:
        node_data = nodes[node_id]
        cache_check_tasks.append(cache_locations(node_id, node_data, read_only=True))

    # Run all cache checks concurrently
    cached_results = await asyncio.gather(*cache_check_tasks)

    # 2. Identify locations that were NOT found in cache
    #    and update the global 'nodes' dictionary if they were found in cache
    uncached_location_ids = []
    for i, node_id in enumerate(locations_to_process_ids):
        cached_data = cached_results[i]
        if cached_data and 'lat' in cached_data and 'lon' in cached_data and (cached_data['lat'] != 0 or cached_data['lon'] != 0):
            # Update the global nodes dictionary as this was loaded from cache
            nodes[node_id].update({'lat': cached_data['lat'], 'lon': cached_data['lon']})
            #logger.info(f"Loaded '{nodes[node_id]['name']}' (ID: {node_id}) from cache: Lat={cached_data['lat']}, Lon={cached_data['lon']}")
        else:
            # This item was not in cache, so it needs geocoding
            uncached_location_ids.append(node_id)

    if not uncached_location_ids:
        logger.info("All potential locations were found in cache. No geocoding needed.")
        return

    logger.info(f"Found {len(uncached_location_ids)} uncached locations requiring geocoding.")

    # 3. Now, process only the uncached items with the required delay
    geocoding_tasks = []
    loop = asyncio.get_running_loop()

    # To enforce delay between *initiating* each geocoding task
    last_task_initiation_time = time.time()

    for i, node_id_to_process in enumerate(uncached_location_ids):
        # Calculate when the next task can be initiated
        next_allowed_initiation_time = last_task_initiation_time + 2.0
        current_time = time.time()

        if current_time < next_allowed_initiation_time:
            sleep_duration = next_allowed_initiation_time - current_time
            logger.info(f"Waiting {sleep_duration:.2f} seconds before initiating geocoding for '{nodes[node_id_to_process]['name']}' (ID: {node_id_to_process})...")
            await asyncio.sleep(sleep_duration)

        # Submit the task to the executor (which will make the blocking API call)
        geocoding_tasks.append(loop.run_in_executor(None, process_location_node_sync, node_id_to_process))

        # Update the time for the last task initiation
        last_task_initiation_time = time.time()

    # Wait for all geocoding tasks to complete
    await asyncio.gather(*geocoding_tasks)

    logger.info("Finished processing locations.")

def get_non_default_metadata(post_metadata, known_keys):
    '''
        Extracts metadata key-value pairs from post_metadata that are NOT
        in the provided list of known_keys.

        Args:
            post_metadata (dict): The full metadata dictionary from the post's front matter.
            known_keys (list): A list of keys that are considered "default" or
                               are handled explicitly elsewhere in your code.

        Returns:
            dict: A new dictionary containing only the key-value pairs from
                post_metadata whose keys are not found in known_keys.
    '''
    non_default_meta = {}
    for key, value in post_metadata.items():
        if key not in known_keys:
            non_default_meta[key] = value
    return non_default_meta

def register_markdown_content_routes(app_instance: Quart, folder_name: str, base_route_prefix: str = '', template_name: str = 'index.html'):
    '''
        Registers routes for Markdown files in a specified folder, including subfolders.
        Handles 'index.md' files within subfolders as landing text for those subcategories
        (e.g., 'text/services/index.md' serves '/services/').

        Files will be accessible at /{base_route_prefix}/{folder_path}/{filename_without_extension} or /{base_route_prefix}/{folder_path}/ for index files.
    '''
    base_content_path = os.path.join(app_instance.root_path, folder_name)

    if not os.path.exists(base_content_path):
        logger.info(f"Warning: Content folder '{folder_name}' not found at {base_content_path}")
        return

    routes_to_register = {}

    for root, dirs, files in os.walk(base_content_path):
        relative_dir_path = os.path.relpath(root, base_content_path).replace('\\', '/')
        if relative_dir_path == '.':
            relative_dir_path = ''

        for filename in files:

            slug_from_filename = os.path.splitext(filename)[0]
            full_filepath = os.path.join(root, filename)

            current_route_path = None
            current_endpoint_name = None

            if slug_from_filename == 'index':
                # If it's an index.md, the route is its parent directory path,
                # AND it should have a trailing slash (unless it's the root '/')
                # e.g., text/services/index.md -> /services/
                # or text/index.md -> /
                if relative_dir_path:
                    # Append a slash to ensure the route is registered as /folder/
                    current_route_path = os.path.join(base_route_prefix, relative_dir_path) + '/'
                else:
                    # For the root index.md, it's just '/'
                    current_route_path = os.path.join(base_route_prefix, relative_dir_path) # This results in '/'

                endpoint_base_name = relative_dir_path.replace('/', '_').strip('_') or 'home'
                current_endpoint_name = f"{folder_name}_{endpoint_base_name}_index"
            else:
                # For regular text, the route includes the slug, no trailing slash.
                current_route_path = os.path.join(base_route_prefix, relative_dir_path, slug_from_filename)
                current_endpoint_name = f"{folder_name}_{current_route_path.replace('/', '_').strip('_')}"

            # Normalize the route path (ensure leading slash, no double slashes)
            current_route_path = '/' + current_route_path.replace('\\', '/').strip('/')
            if not current_route_path:
                current_route_path = '/'

            # Re-add trailing slash if it was an index file and not the root
            if slug_from_filename == 'index' and current_route_path != '/':
                current_route_path += '/'


            # --- Priority Logic for Route Conflicts ---
            if current_route_path in routes_to_register:
                existing_filepath, existing_slug, existing_endpoint_name = routes_to_register[current_route_path]

                if slug_from_filename == 'index' and existing_slug != 'index':
                    logger.info(f"Info: '{current_route_path}' from '{full_filepath}' (index) overwrites existing route from '{existing_filepath}'.")
                    routes_to_register[current_route_path] = (full_filepath, slug_from_filename, current_endpoint_name)
                elif existing_slug == 'index' and slug_from_filename != 'index':
                    logger.info(f"Info: '{current_route_path}' from '{full_filepath}' (non-index) is ignored, '{existing_filepath}' (index) takes precedence.")
                    continue
                else:
                    logger.info(f"Warning: Route conflict for '{current_route_path}'. Overwriting existing registration from '{existing_filepath}' with '{full_filepath}'.")
                    routes_to_register[current_route_path] = (full_filepath, slug_from_filename, current_endpoint_name)
            else:
                routes_to_register[current_route_path] = (full_filepath, slug_from_filename, current_endpoint_name)

    # Now, iterate through the collected and prioritized routes and register them with Quart
    for route_path, (full_filepath, slug, endpoint_name) in routes_to_register.items():
        async def content_view_func_for_route_closure(fp=full_filepath, sl=slug, tn=template_name, folder=folder_name, current_route_path=route_path):
            try:
                with open(fp, 'r', encoding='utf-8') as f:
                    post = frontmatter.load(f)

                md_template_content = post.content
                page_metadata = post.metadata
                page_metadata['type'] = 'page'
                page_metadata['path'] = current_route_path
                page_metadata['slug'] = sl

                author = page_metadata.get('author')
                raw_date = page_metadata.get('date')
                display_date = None

                if isinstance(raw_date, datetime.date):
                    display_date = datetime.datetime.combine(raw_date, datetime.time.min).strftime('%Y-%m-%d %H:%M')
                elif isinstance(raw_date, datetime.datetime):
                    display_date = raw_date.strftime('%Y-%m-%d %H:%M')
                elif isinstance(raw_date, str):
                    try:
                        parsed_date = datetime.datetime.strptime(raw_date, '%Y-%m-%d %H:%M')
                        display_date = raw_date
                    except ValueError:
                        try:
                            parsed_date = datetime.datetime.strptime(raw_date, '%Y-%m-%d')
                            display_date = parsed_date.strftime('%Y-%m-%d %H:%M')
                        except ValueError:
                            display_date = raw_date

                jinja_vars = {
                    'app_name': app_instance.config.get('APP_NAME', 'Default App'),
                    'app_config': app_instance.config,
                    'current_year': datetime.datetime.now().year,
                    'page_metadata': page_metadata,
                    'author': author,
                    'date': display_date
                }

                rendered_jinja_markdown = await render_template_string(
                    md_template_content,
                    **jinja_vars
                )

                html_content = markdown.markdown(rendered_jinja_markdown)

                display_title = page_metadata.get('title', sl.replace('-', ' ').title())

                # Get base url
                base_url = BASE_URL

                return await render_template(
                    tn,
                    content=html_content,
                    title=display_title,
                    app_name=app_instance.config.get('APP_NAME', 'Default App'),
                    app_config=app_instance.config,
                    current_year=datetime.datetime.now().year,
                    page_metadata=page_metadata,
                    author=author,
                    date=display_date,
                    base_url = base_url
                )
            except FileNotFoundError:
                logger.info(f"Error: Markdown file not found at {fp}")
                abort(404)
            except Exception as e:
                logger.info(f"Error processing Markdown file {os.path.basename(fp)}: {e}")
                abort(500)

        app_instance.add_url_rule(route_path, endpoint=endpoint_name, view_func=content_view_func_for_route_closure)
        logger.info(f"Registered route: {route_path} (endpoint: {endpoint_name})")

def format_datetime(dt_object):
    """
        Formats a datetime object to the required ISO 8601 YYYY-MM-DDThh:mm:ssZ format (UTC).
        If the dt_object is naive (no timezone info), it's assumed to be UTC.
    """
    # If datetime is naive, assume it's UTC and add timezone info
    if dt_object.tzinfo is None:
        dt_object = dt_object.replace(tzinfo=datetime.timezone.utc)
    else:
        # Convert to UTC if it has a timezone
        dt_object = dt_object.astimezone(datetime.timezone.utc)

    # Format to ISO 8601 string with 'Z' for UTC.
    # .isoformat(timespec='seconds') gives YYYY-MM-DDTHH:MM:SS.ffffff+HH:MM
    # .replace('+00:00', 'Z') or .replace('-00:00', 'Z') normalizes for UTC
    return dt_object.isoformat(timespec='seconds').replace('+00:00', 'Z').replace('-00:00', 'Z')

async def geolocation_background_service(interval_seconds: int = 3600):
    '''
        Runs get_locations_for_nodes periodically in the background.

        Args:
        interval_seconds (int): The interval in seconds between each check/run.
                                Default is 3600 seconds (1 hour).
    '''
    logger.info(f"Geolocation background service started. Will run every {interval_seconds} seconds.")
    while True:
        try:
            logger.info("Running background geolocation check...")
            await get_locations_for_nodes()
            logger.info("Background geolocation check completed.")
        except asyncio.CancelledError:
            logger.info("Geolocation background service cancelled.")
            break # Exit loop if task is cancelled
        except Exception as e:
            logger.error(f"Error in geolocation background service: {e}", exc_info=True)

        await asyncio.sleep(interval_seconds) # Wait for the next interval

# - - - Routes
@app.route('/')
async def index():
    '''
        Serves the main HTML template for the homepage.
    '''
    # For the homepage, we can set default page_metadata to be just the root path
    page_metadata = {'type': 'home', 'path': '/'}

    node_locations = [
        node_data for node_data in nodes.values()
        if node_data.get('type') == 'location' and
        'lat' in node_data and 'lon' in node_data and
        (node_data['lat'] != 0 or node_data['lon'] != 0)
    ]

    # Add base url
    base_url = BASE_URL

    return await render_template('graph.html',
        app_name=app.config.get('APP_NAME', 'My Website'),
        footer_imprint=app.config.get('FOOTER_IMPRINT', ''),
        app_config=app.config,
        current_year=datetime.datetime.now().year,
        page_metadata=page_metadata,
        base_url = base_url,
        locations = node_locations
    )

@app.route('/api/text')
async def get_texts():
    '''
        API endpoint to return a list of available Markdown page names with their categories
        and hierarchical information based on folder structure.

        - Folders within the 'text' directory are treated as sub-categories,
        which can be used for building sub-menus in navigation.
    '''
    if not text_data:
        # Construct the base path to the directory containing Markdown text
        base_markdown_path = os.path.join(app.root_path, PAGES_FOLDER)

        # Check if the text folder exists
        if not os.path.exists(base_markdown_path):
            logger.info(f"Warning: Pages folder '{PAGES_FOLDER}' not found at {base_markdown_path}")
            return []

        # Use os.walk to traverse directories and files recursively
        for root, dirs, files in os.walk(base_markdown_path):
            # Calculate the 'relative_path_segment' from the base PAGES_FOLDER.
            # This will be used to construct the URL path and parent folder info.
            relative_path_segment = os.path.relpath(root, base_markdown_path).replace('\\', '/')
            if relative_path_segment == '.': # If it's the base folder, relative path is empty string
                relative_path_segment = ''

            for filename in files:
                # Process only Markdown files

                full_filepath = os.path.join(root, filename)
                current_page_lastmod = None # Initialize lastmod for the current page

                try:
                    # Open and parse the Markdown file with front matter
                    with open(full_filepath, 'r', encoding='utf-8') as f:
                        post = frontmatter.load(f)

                    # Attempt to get the raw date from common front matter keys
                    raw_page_date = post.metadata.get('lastmod') or \
                                    post.metadata.get('date') or \
                                    post.metadata.get('published_date')

                    if isinstance(raw_page_date, datetime.date):
                        # If it's a date object, combine with min time to make it datetime, then format
                        dt_obj = datetime.datetime.combine(raw_page_date, datetime.time.min)
                        current_page_lastmod = format_datetime(dt_obj)
                    elif isinstance(raw_page_date, datetime.datetime):
                        # If it's already a datetime object, just format it
                        current_page_lastmod = format_datetime(raw_page_date)
                    elif isinstance(raw_page_date, str):
                        # If it's a string, try parsing it
                        try:
                            # Try parsing with time first (e.g., 'YYYY-MM-DD HH:MM')
                            dt_obj = datetime.datetime.strptime(raw_page_date, '%Y-%m-%d %H:%M')
                            current_page_lastmod = format_datetime(dt_obj)
                        except ValueError:
                            try:
                                # Fallback: Try parsing without time (e.g., 'YYYY-MM-DD')
                                dt_obj = datetime.datetime.strptime(raw_page_date, '%Y-%m-%d')
                                # Add default time (midnight) to make it a datetime object
                                dt_obj = datetime.datetime.combine(dt_obj.date(), datetime.time.min)
                                current_page_lastmod = format_datetime(dt_obj)
                            except ValueError:
                                # If string parsing fails for both formats
                                logger.info(f"Warning: Invalid date string format for {filename} "
                                    f"(front matter 'lastmod'/'date'): '{raw_page_date}'. "
                                    f"Expected %Y-%m-%d or %Y-%m-%d %H:%M.")
                    elif raw_page_date is not None:
                        # Handle cases where 'lastmod' is present but of an unexpected type
                        logger.info(f"Warning: Unexpected date type for {filename} "
                            f"(front matter 'lastmod'/'date'): {type(raw_page_date)}. "
                            f"Date not processed from front matter.")

                    # Determine the page's URL path based on its filename and folder structure
                    page_name_without_ext = os.path.splitext(filename)[0]
                    page_url_path = ''
                    if page_name_without_ext.lower() == 'index':
                        if relative_path_segment:
                            # For 'folder/index.md', path is '/folder/' (with trailing slash)
                            page_url_path = f'/{relative_path_segment}/'
                        else:
                            # For root 'index.md', path is '/'
                            page_url_path = '/'
                    else:
                        if relative_path_segment:
                            # For 'folder/page.md', path is '/folder/page'
                            page_url_path = f'/{relative_path_segment}/{page_name_without_ext}'
                        else:
                            # For root 'page.md', path is '/page'
                            page_url_path = f'/{page_name_without_ext}'

                    # Ensure no double slashes in the path (e.g., if a base_route_prefix was used)
                    page_url_path = page_url_path.replace('//', '/')

                    # Handle categories and tags, ensuring it's always a list
                    categories = post.metadata.get('categories', [])
                    if isinstance(categories, str):
                        categories = [categories]

                    tags = post.metadata.get('tags', [])
                    if isinstance(tags, str):
                        tags = [tags]

                    custom_meta = get_non_default_metadata(post.metadata, known_post_keys)

                    # Append the collected page data to the list
                    text_data.append({
                        'name': page_name_without_ext,
                        'author': post.metadata.get('author'),
                        'title': post.metadata.get('title', page_name_without_ext.replace('-', ' ').title()),
                        'path': page_url_path,
                        'categories': categories,
                        'tags': tags,
                        'type': post.metadata.get('type', 'page'),
                        'lastmod': current_page_lastmod,
                        'content': post.content,
                        'parent_folder': relative_path_segment if relative_path_segment else None,
                        'custom_meta': custom_meta
                    })
                except Exception as e:
                    (f"Error processing Markdown file {full_filepath}: {e}")
                    continue

        # Sort the text data by their URL path for consistent ordering
        text_data.sort(key=lambda x: x['path'])
    return text_data

@app.route('/static/<path:filename>')
async def static_files(filename):
    '''
        Serving static files
    '''
    if filename.endswith('.js') or filename.endswith('.mjs'):
        return await send_from_directory('static/js', filename, mimetype='application/javascript')
    return await send_from_directory(os.path.join(app.root_path, 'static'), filename)

@app.route('/api/graph-data')
async def get_graph_data():
    '''
        API endpoint to return data for a 3D graph, connecting posts, categories, tags, and keywords from content.
        Using https://github.com/vasturiano/force-graph
        MIT License
        Copyright (c) 2018 Vasco Asturiano
    '''
    # --- Establish inter-node connections (Keyword <-> Tag, Keyword <-> Category) ---
    # 1. Connect keywords to tags if they share content items
    for keyword_name, keyword_items in keyword_content_map.items():
        keyword_id = f"kw_{keyword_name}"

        for tag_name, tag_items in tag_content_map.items():
            tag_id = f"tag_{tag_name}"

            # If the keyword itself is also a tag, or if they share content items.
            if keyword_name == tag_name or not keyword_items.isdisjoint(tag_items):
                link_tuple = tuple(sorted((keyword_id, tag_id)))
                if link_tuple not in unique_links:
                    links.append({'source': keyword_id, 'target': tag_id, 'color': '#FFFF00'}) # Yellow link
                    unique_links.add(link_tuple)

    # 2. Connect keywords to categories if they share content items
    for keyword_name, keyword_items in keyword_content_map.items():
        keyword_id = f"kw_{keyword_name}"

        for category_name, category_items in category_content_map.items():
            category_id = f"cat_{category_name}"

            # If the keyword itself is also a category, or if they share content items.
            if keyword_name == category_name or not keyword_items.isdisjoint(category_items):
                link_tuple = tuple(sorted((keyword_id, category_id)))
                if link_tuple not in unique_links:
                    links.append({'source': keyword_id, 'target': category_id, 'color': '#00FFFF'}) # Cyan link
                    unique_links.add(link_tuple)

    # Convert nodes dictionary to a list for ForceGraph
    graph_nodes = list(nodes.values())

    # Save graph.json to disk ./static/cache/
    # ToDo: - only save if no lat lon or lat lon 0
    try:
        # Create the data dictionary to be saved
        data_to_save = {
            'nodes': graph_nodes,
            'links': links
        }
        logger.info(graph_nodes)
        # Save to GRAPH_CACHE_PATH using the json_serial function for non-standard types
        with open(GRAPH_CACHE_PATH, 'w', encoding='utf-8') as f:
            json.dump(data_to_save, f, indent=4)
        logger.info(f"Graph data saved to {GRAPH_CACHE_PATH} at {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    except Exception as e:
        logger.info(f"Error saving graph data to {GRAPH_CACHE_PATH}: {e}")

    return jsonify({'nodes': graph_nodes, 'links': links})

@app.before_serving
async def startup():
    # Ensure folders exist
    os.makedirs('static', exist_ok=True)
    os.makedirs('templates', exist_ok=True)
    os.makedirs(PAGES_FOLDER, exist_ok=True)

    global nodes
    global links

    # Register routes
    register_markdown_content_routes(app, folder_name=PAGES_FOLDER, template_name='index.html')

    if not os.path.exists('./static/cache/graph.json'):
        # --- Process Pages ---
        text_data = await get_texts()
        for page in text_data:
            process_content_item(page, 'page')
    else:
        # Load graph to nodes and links
        try:
            with open('./static/cache/graph.json', 'r', encoding='utf-8') as f:
                graph_data = json.load(f)

            # Convert the list of nodes into a dictionary with node_id as keys
            # Assuming each node_data dict has an 'id' key
            nodes_list = graph_data.get('nodes', [])
            nodes = {node['id']: node for node in nodes_list if 'id' in node}

            links = graph_data.get('links', [])
            logger.info("Graph loaded successfully from cache.")
        except FileNotFoundError:
            logger.error("Error: graph.json not found, even though os.path.exists returned True. This is unexpected.")
        except json.JSONDecodeError:
            logger.error("Error: Could not decode graph.json. It might be corrupted or malformed.")
        except Exception as e:
            logger.error(f"An unexpected error occurred while loading graph.json: {e}")

    logger.info("Starting geolocation background service as an asyncio task.")
    # Store the task in a global variable or app context for later cancellation if needed
    # If using Quart, you might store it in app.background_tasks = []
    # For this example, we'll use a global.
    global geolocation_task
    geolocation_task = asyncio.create_task(geolocation_background_service(interval_seconds=3600))

if __name__ == '__main__':
    logging.basicConfig(filename='app.log', level=logging.INFO)
    asyncio.run(app.run_task())
