import os
import collections
from dotenv import load_dotenv

# Loading environment variables
load_dotenv()

class Config:
    """
        Centralized configuration class for the application.

        This class loads environment variables and defines application-wide settings,
        making them easily accessible and manageable from a single location.
    """
    # --- Paths and Caching ---
    BASE_URL = os.getenv('BASE_URL')
    CACHE_DIR = os.path.join('static', 'cache', 'locations')
    GRAPH_CACHE_PATH = os.path.join('static', 'cache', 'graph.json')

    # --- Application Settings ---
    PAGES_FOLDER = 'text'
    # Default logging level; can be overridden by environment variable
    LOGGING_LEVEL = os.getenv('LOGGING_LEVEL', 'INFO').upper()

    # --- Quart Configuration ---
    TEMPLATES_AUTO_RELOAD = True

    # --- Geocoding API Configuration ---
    GEOCODE_API_KEY = os.getenv('GEOCODE_API_KEY')
    GEOCODE_BASE_URL = "https://geocode.maps.co/search?q="
    # Geocoding API call rate limit (e.g., 2.0 seconds between calls)
    GEOCODE_DELAY_SECONDS = 2.0

    # --- Graph build settings
    GRAPH_REBUILD_INTERVAL = 7000

    # --- Feature Flags ---
    # Set to True to enable keyword analysis with TextBlob
    ANALYZE_WITH_TEXTBLOB = False

    # --- Known Metadata Keys ---
    # These keys are considered "default" and are handled explicitly.
    # Any other keys found in markdown frontmatter will be treated as custom metadata.
    KNOWN_POST_KEYS = [
        'slug', 'title', 'author', 'date', 'datetime_obj',
        'categories', 'tags', 'path', 'type', 'lastmod',
        'content','description', 'image', 'image_alt'
    ]

    # Define your mapping of detected languages to full spaCy models
    # IMPORTANT: Ensure these models are downloaded
    # (e.g., python -m spacy download en_core_web_lg)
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

    @classmethod
    def apply_to_quart_app(cls, app):
        """
            Applies a subset of this configuration directly to a Quart app instance.
        """
        app.config['TEMPLATES_AUTO_RELOAD'] = cls.TEMPLATES_AUTO_RELOAD
        for key, value in os.environ.items():
            app.config[key] = value

    @classmethod
    def create_directories(cls):
        """
            Ensures necessary cache and static directories exist.
        """
        os.makedirs(cls.CACHE_DIR, exist_ok=True)
        os.makedirs(os.path.dirname(cls.GRAPH_CACHE_PATH), exist_ok=True)
        os.makedirs('static', exist_ok=True)
        os.makedirs('templates', exist_ok=True)
        os.makedirs(cls.PAGES_FOLDER, exist_ok=True)
