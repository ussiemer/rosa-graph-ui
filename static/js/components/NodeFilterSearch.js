// static/js/components/NodeFilterSearch.js
import { getDOMElements } from '../utils/domElements.js'; // Import the function
import { DEFAULT_NUM_CONNECTIONS_THRESHOLD } from '../utils/constants.js';

class NodeFilterSearch {
    constructor(graphInstance, originalGraphData) {
        this.dom = getDOMElements(); // Get all DOM elements
        this.graphSearchInput = this.dom.graphSearchInput; // Access the specific input element

        this.graphInstance = graphInstance;
        this.originalGraphData = originalGraphData;
        this.currentFilterType = 'all'; // Default filter type
        this.numConnectionsThreshold = DEFAULT_NUM_CONNECTIONS_THRESHOLD;

        this.initEventListeners();
    }

    /**
     * Initializes event listeners for search input and filter buttons.
     */
    initEventListeners() {
        if (this.graphSearchInput) { // Use this.graphSearchInput
            this.graphSearchInput.addEventListener('input', this.handleSearchInput.bind(this));
        } else {
            console.warn("NodeFilterSearch: graphSearchInput element not found. Search functionality may be limited.");
        }

        // Add event listeners for type filter buttons
        document.querySelectorAll('.filter-btn').forEach(button => {
            button.addEventListener('click', (event) => {
                const filterType = event.target.dataset.filterType;
                this.applyFilter(filterType);
            });
        });
    }

    /**
     * Handles search input, applying filter to the graph.
     * @param {Event} event - The input event.
     */
    handleSearchInput(event) {
        const searchTerm = event.target.value.toLowerCase().trim();
        this.applyFilter(this.currentFilterType, searchTerm); // Re-apply current type filter with search term
    }

    /**
     * Applies search and/or type filters to the graph data.
     * @param {string} filterType - The type of filter to apply ('all', 'page', 'category', etc.).
     * @param {string} [searchTerm=''] - Optional search term for node names/properties.
     */
    applyFilter(filterType, searchTerm = this.graphSearchInput ? this.graphSearchInput.value.toLowerCase().trim() : '') {
        this.currentFilterType = filterType; // Update the current filter type

        let filteredNodes = [];
        let filteredLinks = [];

        // Apply type filter first
        let typeFilteredNodes = [];
        if (filterType !== 'all') {
            typeFilteredNodes = this.originalGraphData.nodes.filter(node =>
                node.type === filterType || (node.numConnections >= this.numConnectionsThreshold) // Keep nodes if they match type OR are above threshold
            );
        } else {
            // For 'all', only show nodes above connection threshold by default
            typeFilteredNodes = this.originalGraphData.nodes.filter(node => node.numConnections >= this.numConnectionsThreshold);
        }

        // Apply search filter on the type-filtered nodes
        if (searchTerm) {
            const tempVisibleNodeIds = new Set(); // Use a Set for efficient lookups
            filteredNodes = typeFilteredNodes.filter(node => {
                const nameMatch = node.name && node.name.toLowerCase().includes(searchTerm);
                const typeMatch = node.type && node.type.toLowerCase().includes(searchTerm);
                const tagsMatch = Array.isArray(node.tags) && node.tags.some(tag => tag.toLowerCase().includes(searchTerm));
                const categoriesMatch = Array.isArray(node.categories) && node.categories.some(cat => cat.toLowerCase().includes(searchTerm));
                const keywordsMatch = Array.isArray(node.keywords) && node.keywords.some(kw => kw.toLowerCase().includes(searchTerm));
                const descriptionMatch = node.description && node.description.toLowerCase().includes(searchTerm);
                const authorMatch = node.author && node.author.toLowerCase().includes(searchTerm);
                const languageMatch = node.language && node.language.toLowerCase().includes(searchTerm);
                const contentMatch = node.content && node.content.toLowerCase().includes(searchTerm);

                if (nameMatch || typeMatch || tagsMatch || categoriesMatch || keywordsMatch || descriptionMatch || authorMatch || languageMatch || contentMatch) {
                    tempVisibleNodeIds.add(node.id); // Add id to set if node matches search
                    return true;
                }
                return false;
            });

            // Filter links to only include those between the currently visible (searched) nodes
            filteredLinks = this.originalGraphData.links.filter(link => {
                // Ensure link source/target are IDs, not objects, for consistent Set lookup
                const sourceId = (typeof link.source === 'object') ? link.source.id : link.source;
                const targetId = (typeof link.target === 'object') ? link.target.id : link.target;
                return tempVisibleNodeIds.has(sourceId) && tempVisibleNodeIds.has(targetId);
            });
        } else {
            // If no search term, use the nodes already filtered by type
            const typeFilteredNodeIds = new Set(typeFilteredNodes.map(node => node.id));
            filteredNodes = typeFilteredNodes; // These are already type-filtered
            filteredLinks = this.originalGraphData.links.filter(link => {
                const sourceId = (typeof link.source === 'object') ? link.source.id : link.source;
                const targetId = (typeof link.target === 'object') ? link.target.id : link.target;
                return typeFilteredNodeIds.has(sourceId) && typeFilteredNodeIds.has(targetId);
            });
        }

        // Update the graph with the final filtered data
        this.graphInstance.graphData({ nodes: filteredNodes, links: filteredLinks });
        this.graphInstance.d3ReheatSimulation();
    }
}

export default NodeFilterSearch;
