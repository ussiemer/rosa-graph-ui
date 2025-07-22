// static/js/components/NodeFilterSearch.js
import { getDOMElements } from '../utils/domElements.js';
import { DEFAULT_NUM_CONNECTIONS_THRESHOLD } from '../utils/constants.js';

class NodeFilterSearch {
    constructor(graphInstance, originalGraphData) {
        this.dom = getDOMElements();
        this.graphInstance = graphInstance;
        this.originalGraphData = originalGraphData;
        this.currentFilterType = 'all'; // Default filter type
        this.numConnectionsThreshold = DEFAULT_NUM_CONNECTIONS_THRESHOLD;

        // Search
        this.graphSearchInput = this.dom.graphSearchInput;
        this.currentSearchTerm = ''; // New: To store the current search term

        // Initialize all slider properties using this.dom
        this.pageSizeSlider = this.dom.pageSizeSilder;
        this.categorySizeSlider = this.dom.catgorySizeSilder;
        this.tagSizeSlider = this.dom.tagSizeSilder;
        this.authorSizeSlider = this.dom.authorSizeSilder;
        this.keywordSizeSlider = this.dom.keywordSizeSilder;
        this.linkWidthSlider = this.dom.linkWidthSlider;
        this.locationSlider = this.dom.locationSlider;
        this.organizationSlider = this.dom.organizationSlider;
        this.personSlider = this.dom.personSlider;
        this.customMetaSlider = this.dom.customMetaSlider;
        this.chargeStrengthSlider = this.dom.chargeStrengthSlider;
        this.linkStrengthSlider = this.dom.linkStrengthSlider;
        this.velocityDecaySlider = this.dom.velocityDecaySlider;
        this.textFontSizeSlider = this.dom.textFontSizeSlider;
        this.numConnectionsThresholdSlider = this.dom.numConnectionsThresholdSlider;

        this.initEventListeners();
    }

    /**
     * Initializes event listeners for filter buttons and all sliders.
     * The search input listener will be handled externally (e.g., in Search.js or App.js).
     */
    initEventListeners() {

        // Add event listener for graph search
        if (this.graphSearchInput) {
            this.graphSearchInput.addEventListener('input', this.handleSearchInput.bind(this));
        } else {
            console.warn("NodeFilterSearch: Search input element 'graphSearchInput' not found.");
        }

        // Add event listeners for type filter buttons (using the 'filter-btn' class)
        document.querySelectorAll('.filter-btn').forEach(button => {
            button.addEventListener('click', (event) => {
                const filterType = event.target.dataset.filterType;
                // When a type filter button is clicked, we apply the type filter
                // and preserve the current search term.
                this.applyFilter(filterType, this.currentSearchTerm);
            });
        });

        // Add event listeners for all sliders using the helper method
        this.addSliderListener(this.numConnectionsThresholdSlider, this.handleNumConnectionsThresholdChange.bind(this));

        // Node size sliders (each bound with its specific node type)
        this.addSliderListener(this.pageSizeSlider, this.handleNodeSizeChange.bind(this, 'page'));
        this.addSliderListener(this.categorySizeSlider, this.handleNodeSizeChange.bind(this, 'category'));
        this.addSliderListener(this.tagSizeSlider, this.handleNodeSizeChange.bind(this, 'tag'));
        this.addSliderListener(this.authorSizeSlider, this.handleNodeSizeChange.bind(this, 'author'));
        this.addSliderListener(this.keywordSizeSlider, this.handleNodeSizeChange.bind(this, 'keyword'));
        this.addSliderListener(this.locationSlider, this.handleNodeSizeChange.bind(this, 'location'));
        this.addSliderListener(this.organizationSlider, this.handleNodeSizeChange.bind(this, 'organization'));
        this.addSliderListener(this.personSlider, this.handleNodeSizeChange.bind(this, 'person'));
        this.addSliderListener(this.customMetaSlider, this.handleNodeSizeChange.bind(this, 'custom_meta')); // Assuming 'custom_meta' is the type

        // Link width slider
        this.addSliderListener(this.linkWidthSlider, this.handleLinkWidthChange.bind(this));

        // Force simulation sliders
        this.addSliderListener(this.chargeStrengthSlider, this.handleChargeStrengthChange.bind(this));
        this.addSliderListener(this.linkStrengthSlider, this.handleLinkStrengthChange.bind(this));
        this.addSliderListener(this.velocityDecaySlider, this.handleVelocityDecayChange.bind(this));

        // Text font size slider
        this.addSliderListener(this.textFontSizeSlider, this.handleTextFontSizeChange.bind(this));
    }

    /**
     * Handles input changes in the search field.
     * Applies both the current type filter and the search term.
     * @param {Event} event - The input event.
     */
    handleSearchInput(event) {
        const searchTerm = event.target.value.toLowerCase().trim();
        this.applyFilter(this.currentFilterType, searchTerm);
    }

    /**
     * Helper to safely add event listeners to slider elements.
     * @param {HTMLElement} sliderElement - The HTML input range element.
     * @param {function} handler - The event handler function.
     */
    addSliderListener(sliderElement, handler) {
        if (sliderElement) {
            sliderElement.addEventListener('input', handler);
        } else {
            // Log the ID of the missing slider for easier debugging
            console.warn(`NodeFilterSearch: Slider element with ID '${sliderElement ? sliderElement.id : 'unknown'}' not found.`);
        }
    }

    // Removed: handleSearchInput - this will be managed by Search.js and passed in
    // No longer directly handling search input

    /**
     * Handles changes to the number of connections threshold slider.
     * Re-applies the current filter with the new threshold.
     * @param {Event} event - The input event.
     */
    handleNumConnectionsThresholdChange(event) {
        this.numConnectionsThreshold = parseInt(event.target.value, 10);
        // Re-apply current filter with new threshold and current search term
        this.applyFilter(this.currentFilterType, this.currentSearchTerm);
    }

    /**
     * Handles changes to node size sliders.
     * This method assumes `graphInstance` has a `setNodeSize(nodeType, value)` method
     * or a way to dynamically update node sizes based on type.
     * @param {string} nodeType - The type of node this slider controls (e.g., 'page', 'category').
     * @param {Event} event - The input event.
     */
    handleNodeSizeChange(nodeType, event) {
        const value = parseFloat(event.target.value);
        console.log(`Node type '${nodeType}' size changed to: ${value}`);
        if (this.graphInstance.setNodeSize) {
            this.graphInstance.setNodeSize(nodeType, value);
            this.graphInstance.d3ReheatSimulation();
        } else {
            console.warn(`Graph instance does not have a 'setNodeSize' method for type '${nodeType}'.`);
        }
    }

    /**
     * Handles changes to the link width slider.
     * This method assumes `graphInstance` has a `setLinkWidth(value)` method.
     * @param {Event} event - The input event.
     */
    handleLinkWidthChange(event) {
        const value = parseFloat(event.target.value);
        console.log(`Link width changed to: ${value}`);
        if (this.graphInstance.setLinkWidth) {
            this.graphInstance.setLinkWidth(value);
        } else {
            console.warn("Graph instance does not have a 'setLinkWidth' method.");
        }
    }

    /**
     * Handles changes to the charge strength slider.
     * Directly affects the D3 force simulation's 'charge' force.
     * @param {Event} event - The input event.
     */
    handleChargeStrengthChange(event) {
        const value = parseFloat(event.target.value);
        console.log(`Charge strength changed to: ${value}`);
        if (this.graphInstance.d3Force) {
            this.graphInstance.d3Force('charge').strength(value);
            this.graphInstance.d3ReheatSimulation();
        } else {
            console.warn("Graph instance does not expose 'd3Force' for charge strength control.");
        }
    }

    /**
     * Handles changes to the link strength slider.
     * Directly affects the D3 force simulation's 'link' force.
     * @param {Event} event - The input event.
     */
    handleLinkStrengthChange(event) {
        const value = parseFloat(event.target.value);
        console.log(`Link strength changed to: ${value}`);
        if (this.graphInstance.d3Force) {
            this.graphInstance.d3Force('link').strength(value);
            this.graphInstance.d3ReheatSimulation();
        } else {
            console.warn("Graph instance does not expose 'd3Force' for link strength control.");
        }
    }

    /**
     * Handles changes to the velocity decay slider.
     * Directly affects the D3 force simulation's velocity decay.
     * @param {Event} event - The input event.
     */
    handleVelocityDecayChange(event) {
        const value = parseFloat(event.target.value);
        console.log(`Velocity decay changed to: ${value}`);
        if (this.graphInstance.d3Simulation) {
            this.graphInstance.d3Simulation().velocityDecay(value);
            this.graphInstance.d3ReheatSimulation();
        } else {
            console.warn("Graph instance does not expose 'd3Simulation' for velocity decay control.");
        }
    }

    /**
     * Handles changes to the text font size slider.
     * This method assumes `graphInstance` has a `setTextFontSize(value)` method.
     * @param {Event} event - The input event.
     */
    handleTextFontSizeChange(event) {
        const value = parseFloat(event.target.value);
        console.log(`Text font size changed to: ${value}`);
        if (this.graphInstance.setTextFontSize) {
            this.graphInstance.setTextFontSize(value);
        } else {
            console.warn("Graph instance does not have a 'setTextFontSize' method.");
        }
    }

    /**
     * Applies search and/or type filters to the graph data.
     * @param {string} filterType - The type of filter to apply ('all', 'page', 'category', etc.).
     * @param {string} [searchTerm=''] - Optional search term for node names/properties.
     */
    applyFilter(filterType, searchTerm = '') {
        this.currentFilterType = filterType;
        this.currentSearchTerm = searchTerm; // Store the search term

        let nodesToProcess = [...this.originalGraphData.nodes];
        let linksToProcess = [...this.originalGraphData.links];

        // 1. Apply Type Filter
        if (filterType !== 'all') {
            //console.log("Applying filter type:", filterType);
            const types = filterType.split('+');
            nodesToProcess = nodesToProcess.filter(node =>
                types.some(type => node.type === type)
            );
        }

        // 2. Apply Number of Connections Threshold
        nodesToProcess = nodesToProcess.filter(node =>
            node.numConnections >= this.numConnectionsThreshold
        );

        // 3. Apply Search Term Filter
        if (searchTerm) {
            console.log("Applying search term:", searchTerm);
            // Convert the search term to lowercase once
            const lowerCaseSearchTerm = searchTerm.toLowerCase();

            const tempSearchFilteredNodes = nodesToProcess.filter(node => {
                // Convert each node property to lowercase before checking for inclusion
                const nameMatch = node.name && node.name.toLowerCase().includes(lowerCaseSearchTerm);
                const typeMatch = node.type && node.type.toLowerCase().includes(lowerCaseSearchTerm);

                // For arrays (tags, categories, keywords), iterate and convert each item
                const tagsMatch = Array.isArray(node.tags) && node.tags.some(tag => tag.toLowerCase().includes(lowerCaseSearchTerm));
                const categoriesMatch = Array.isArray(node.categories) && node.categories.some(cat => cat.toLowerCase().includes(lowerCaseSearchTerm));
                const keywordsMatch = Array.isArray(node.keywords) && node.keywords.some(kw => kw.toLowerCase().includes(lowerCaseSearchTerm));

                const descriptionMatch = node.description && node.description.toLowerCase().includes(lowerCaseSearchTerm);
                const authorMatch = node.author && node.author.toLowerCase().includes(lowerCaseSearchTerm);
                const languageMatch = node.language && node.language.toLowerCase().includes(lowerCaseSearchTerm);
                const contentMatch = node.content && node.content.toLowerCase().includes(lowerCaseSearchTerm);

                return nameMatch || typeMatch || tagsMatch || categoriesMatch || keywordsMatch || descriptionMatch || authorMatch || languageMatch || contentMatch;
            });
            console.log(tempSearchFilteredNodes);
            nodesToProcess = tempSearchFilteredNodes;
        }

        // 4. Filter Links based on currently visible nodes
        const visibleNodeIds = new Set(nodesToProcess.map(node => node.id));
        linksToProcess = linksToProcess.filter(link => {
            const sourceId = (typeof link.source === 'object') ? link.source.id : link.source;
            const targetId = (typeof link.target === 'object') ? link.target.id : link.target;
            return visibleNodeIds.has(sourceId) && visibleNodeIds.has(targetId);
        });

        // Update the graph with the final filtered data
        this.graphInstance.graphData({ nodes: nodesToProcess, links: linksToProcess });
        this.graphInstance.d3ReheatSimulation(1);
    }

    setConnectionThreshold(threshold) {
        this.numConnectionsThreshold = threshold; // Corrected property name
        console.log(`NodeFilterSearch: Connection threshold set to ${this.numConnectionsThreshold}`);
    }

    getCurrentFilterType() {
        return this.currentFilterType;
    }
}

export default NodeFilterSearch;
