import logging
from typing import Dict, Any, Set, Tuple
from collections import defaultdict
from nlp_service import NLP_Service
from geocoding_service import GeoCoding
from config import Config

logger = logging.getLogger(__name__)

class Graph:
    def __init__(self, geocoding_service: GeoCoding):
        self.nodes: Dict[str, Any] = {}
        self.links: list = []
        self._unique_links: Set[Tuple[str, str]] = set()
        self.geocoding_service = geocoding_service
        self.nlp_service = NLP_Service()

        self.keyword_content_map: Dict[str, Set[str]] = defaultdict(set)
        self.tag_content_map: Dict[str, Set[str]] = defaultdict(set)
        self.category_content_map: Dict[str, Set[str]] = defaultdict(set)
        self.location_content_map: Dict[str, Set[str]] = defaultdict(set)
        self.person_content_map: Dict[str, Set[str]] = defaultdict(set)
        self.org_content_map: Dict[str, Set[str]] = defaultdict(set)
        self.norp_content_map: Dict[str, Set[str]] = defaultdict(set)
        self.custom_meta_content_map: Dict[str, Set[str]] = defaultdict(set)
        self.date_content_map: Dict[str, Set[str]] = defaultdict(set)

    async def process_content_item(self, item: Dict[str, Any], content_type: str):
        """
        Processes a content item, creates a node for it, and links it to entities.
        """
        page_id = f"page_{item['path']}"
        page_node = {
            'id': page_id,
            'name': item['title'],
            'path': item['path'],
            'type': 'page',
            'lastmod': item['lastmod'],
            'color': Config.NODE_COLORS['page'],
            'size': 20,
        }
        self.nodes[page_id] = page_node

        # Add links for categories and tags
        for tag in item.get('tags', []):
            self._add_entity_node('tag', tag, page_id)

        for category in item.get('categories', []):
            self._add_entity_node('category', category, page_id)

        # Handle custom_meta as a dictionary
        if 'custom_meta' in item and isinstance(item['custom_meta'], dict):
            for key, value in item['custom_meta'].items():
                self._add_entity_node('custom_meta', key, page_id)

        # Handle date as a single value
        if 'date' in item:
            self._add_entity_node('date', str(item['date']), page_id)

        # Process text content for named entities (keywords, locations, persons, etc.)
        try:
            persons, locations, organizations, norps = self.nlp_service.analyze_text_for_entities(item['content'])

            for person in persons:
                self._add_entity_node('person', person, page_id)
            for location in locations:
                self._add_entity_node('location', location, page_id)
            for organization in organizations:
                self._add_entity_node('organization', organization, page_id)
            for norp in norps:
                self._add_entity_node('norp', norp, page_id)

            # --- ADDED: KEYWORD ANALYSIS ---
            if Config.ANALYZE_WITH_TEXTBLOB:
                keywords = self.nlp_service.analyze_text_for_keywords(item['content'])
                for keyword in keywords:
                    self._add_entity_node('keyword', keyword, page_id)
                    self.keyword_content_map[keyword].add(page_id)

        except Exception as e:
            logger.error(f"Error processing NLP entities for page '{page_id}': {e}", exc_info=True)

    def _add_entity_node(self, node_type: str, node_name: str, source_page_id: str):
        """Helper to add an entity node and a link from a content page."""

        if not node_name:
            return

        node_id = f"{node_type}_{node_name}"

        if node_id not in self.nodes:
            node = {
                'id': node_id,
                'name': node_name,
                'type': node_type,
                'color': Config.NODE_COLORS.get(node_type, Config.NODE_COLORS['default']),
                'size': 14,
            }
            if node_type == 'location':
                node.update({'lat': 0, 'lon': 0})

            if node_type in ['custom_meta', 'date']:
                node['size'] = 12

            self.nodes[node_id] = node

        self._add_link(source_page_id, node_id, Config.LINK_COLORS.get(node_type, '#CCCCCC'))

        # Add to the content map
        if node_type == 'tag': self.tag_content_map[node_name].add(source_page_id)
        elif node_type == 'category': self.category_content_map[node_name].add(source_page_id)
        elif node_type == 'location': self.location_content_map[node_name].add(source_page_id)
        elif node_type == 'person': self.person_content_map[node_name].add(source_page_id)
        elif node_type == 'organization': self.org_content_map[node_name].add(source_page_id)
        elif node_type == 'keyword': self.keyword_content_map[node_name].add(source_page_id)
        elif node_type == 'norp': self.norp_content_map[node_name].add(source_page_id)
        elif node_type == 'custom_meta': self.custom_meta_content_map[node_name].add(source_page_id)
        elif node_type == 'date': self.date_content_map[node_name].add(source_page_id)

    def _add_link(self, source_id: str, target_id: str, color: str = '#999'):
        """Adds a link between two nodes, checking for duplicates."""
        link_tuple = tuple(sorted((source_id, target_id)))
        if link_tuple not in self._unique_links:
            self.links.append({
                'source': source_id,
                'target': target_id,
                'color': color,
                'value': 1,
            })
            self._unique_links.add(link_tuple)

    @staticmethod
    def get_non_default_metadata(metadata: Dict[str, Any], known_keys: Set[str]) -> Dict[str, Any]:
        """Returns metadata keys not in the list of known keys."""
        # This method is fine as it is.
        return {key: value for key, value in metadata.items() if key not in known_keys}
