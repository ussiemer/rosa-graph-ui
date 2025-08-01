# tasks.py
import asyncio
import logging
import json
import datetime
import os
from quart import Quart
import frontmatter
from geocoding_service import GeoCoding
from graph import Graph
from utils import Utils
from config import Config

logger = logging.getLogger(__name__)

class Tasks:
    """
    A class to manage all long-running background tasks and services.
    """
    text_data = []
    graph_data = {'nodes': [], 'links': []}
    graph_instance = None
    geocoding_service = None

    @staticmethod
    async def load_and_build_graph(app: Quart):
        """
        Loads content, builds the knowledge graph, and caches it.
        """
        logger.info("Starting graph data loading and building task.")

        # Initialize services
        Tasks.geocoding_service = GeoCoding(app.config.get('GEOLOCATION_API_KEY'))
        Tasks.graph_instance = Graph(Tasks.geocoding_service)

        try:
            if os.path.exists(Config.GRAPH_CACHE_PATH):
                with open(Config.GRAPH_CACHE_PATH, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                    Tasks.graph_data = data
                logger.info("Graph loaded successfully from cache.")

                Tasks.graph_instance.nodes = {node['id']: node for node in Tasks.graph_data.get('nodes', [])}
                Tasks.graph_instance.links = Tasks.graph_data.get('links', [])
                Tasks.graph_instance._unique_links = set(
                    tuple(sorted((link['source'], link['target']))) for link in Tasks.graph_data.get('links', [])
                )
            else:
                logger.info("No graph cache found. Building graph from scratch.")
                await Tasks._process_all_content(app)
                await Tasks._build_inter_node_links()
                Tasks.graph_data = {'nodes': list(Tasks.graph_instance.nodes.values()), 'links': Tasks.graph_instance.links}
                Tasks._save_graph_to_cache()

            # Start the background geolocation service correctly
            asyncio.create_task(Tasks._geolocation_background_service(Tasks.geocoding_service, interval_seconds=3600))

        except Exception as e:
            logger.error(f"Failed to load or build graph: {e}", exc_info=True)
            Tasks.graph_data = {'nodes': [], 'links': []}

    @staticmethod
    async def _process_all_content(app: Quart):
        """Helper to load all markdown content and process it for graph nodes."""
        base_markdown_path = os.path.join(app.root_path, Config.PAGES_FOLDER)

        for root, dirs, files in os.walk(base_markdown_path):
            for filename in files:
                full_filepath = os.path.join(root, filename)
                try:
                    with open(full_filepath, 'r', encoding='utf-8') as f:
                        post = frontmatter.load(f)

                    raw_date = post.metadata.get('lastmod') or post.metadata.get('date')
                    formatted_date = Utils.format_datetime(raw_date) if raw_date else None

                    relative_path = os.path.relpath(root, base_markdown_path).replace('\\', '/')
                    if relative_path == '.': relative_path = ''
                    slug = os.path.splitext(filename)[0]
                    page_url_path = f'/{relative_path}/{slug}'.replace('//', '/')
                    if slug.lower() == 'index':
                        page_url_path = f'/{relative_path}/' if relative_path else '/'

                    item = {
                        'title': post.metadata.get('title', slug.replace('-', ' ').title()),
                        'author': post.metadata.get('author'),
                        'path': page_url_path,
                        'type': post.metadata.get('type', 'page'),
                        'parent_folder': relative_path,
                        'lastmod': formatted_date,
                        'content': post.content,
                        'categories': post.metadata.get('categories', []),
                        'tags': post.metadata.get('tags', []),
                        'custom_meta': Graph.get_non_default_metadata(post.metadata, Config.KNOWN_POST_KEYS)
                    }

                    Tasks.text_data.append(item)
                    # Call the graph instance's method to process the item
                    await Tasks.graph_instance.process_content_item(item, 'page')

                except Exception as e:
                    logger.error(f"Error processing Markdown file {full_filepath}: {e}", exc_info=True)
                    continue

        Tasks.text_data.sort(key=lambda x: x['path'])

    @staticmethod
    async def _build_inter_node_links():
        """
        Creates links between non-content nodes (e.g., keywords, tags, categories).
        """
        graph = Tasks.graph_instance
        # ... (rest of the link-building logic remains the same) ...
        # 1. Connect keywords to tags if they share content items
        for keyword_name, keyword_items in graph.keyword_content_map.items():
            keyword_id = f"kw_{keyword_name}"
            for tag_name, tag_items in graph.tag_content_map.items():
                tag_id = f"tag_{tag_name}"
                if keyword_name == tag_name or not keyword_items.isdisjoint(tag_items):
                    graph._add_link(keyword_id, tag_id, '#FFFF00') # Yellow link

        # 2. Connect keywords to categories
        for keyword_name, keyword_items in graph.keyword_content_map.items():
            keyword_id = f"kw_{keyword_name}"
            for category_name, category_items in graph.category_content_map.items():
                category_id = f"cat_{category_name}"
                if keyword_name == category_name or not keyword_items.isdisjoint(category_items):
                    graph._add_link(keyword_id, category_id, '#00FFFF') # Cyan link


    @staticmethod
    def _save_graph_to_cache():
        """
        Saves the current state of the graph to a JSON file.
        """
        try:
            os.makedirs(os.path.dirname(Config.GRAPH_CACHE_PATH), exist_ok=True)
            graph_data_to_save = {
                'nodes': list(Tasks.graph_instance.nodes.values()),
                'links': Tasks.graph_instance.links
            }
            with open(Config.GRAPH_CACHE_PATH, 'w', encoding='utf-8') as f:
                json.dump(graph_data_to_save, f, indent=4)
            logger.info("Graph data saved to cache successfully.")
        except Exception as e:
            logger.error(f"Error saving graph data to cache: {e}")

    @staticmethod
    async def _geolocation_background_service(geocoding_service: GeoCoding, interval_seconds: int = 3600):
        """
        A periodic background task to geocode un-geocoded location nodes.
        """
        while True:
            try:
                # The geocoding service now orchestrates the geocoding itself.
                # We just need to pass it the nodes dictionary.
                await geocoding_service.get_locations_for_nodes(Tasks.graph_instance.nodes)

                # After geocoding, save the updated graph
                Tasks._save_graph_to_cache()
            except Exception as e:
                logger.error(f"An error occurred in the geolocation background service: {e}")

            await asyncio.sleep(interval_seconds)
