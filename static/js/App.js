// static/js/components/App.js

// --- 1. Imports ---
// Utility Imports
import { getDOMElements } from './utils/domElements.js';
import * as CONST from './utils/constants.js';
import { calculateNodeConnections, toggleFullScreen, toggleSettingsPanel } from './utils/helpers.js';

// Component Imports
import InfoPanel from './components/InfoPanel.js';
import MapViewer from './components/MapViewer.js';
import NodeFilterSearch from './components/NodeFilterSearch.js';
import ForceGraphConfig from './components/ForceGraphConfig.js';
import { DataService } from './services/DataService.js';
import { ThemeToggle } from './components/ThemeToggle.js';
import { Collapsible } from './components/Collapsible.js';
import { Navigation } from './components/Navigation.js';
import { Search } from './components/Search.js';
import { Breadcrumbs } from './components/BreadCrumbs.js';
import { PageRoll } from './components/PageRoll.js';

// D3 Force local libs (ensure these paths are correct relative to main.js)
// If you uncomment force settings in ForceGraphConfig, you'll need these
// import forceCollide from "/static/js/lib/collide.js";
// import forceManyBody from "/static/js/lib/manyBody.js";
// import forceLink from "/static/js/lib/link.js";
// import forceX from "/static/js/lib/x.js";
// import forceY from "/static/js/lib/y.js";
// import forceCenter from "/static/js/lib/center.js";
// import simulation from "/static/js/lib/simulation.js";
// import { dispatch } from "/static/js/lib/d3-dispatch.mjs";
// import { quadtree } from "/static/js/lib/d3-quadtree.mjs";
// import { timer } from "/static/js/lib/d3-timer.mjs";

export class App {
    constructor() {
        // --- 2. Initialize DOM Elements ---
        // Get all necessary DOM elements once at the start.
        this.dom = getDOMElements();

        // --- 3. Initialize Services ---
        this.dataService = new DataService();

        // --- 4. Application State ---
        this.graphInstance = null;
        this.originalGraphData = null;
        this.nodeTypeSizeMultipliers = {
            pageSize: CONST.DEFAULT_PAGE_SIZE,
            categorySize: CONST.DEFAULT_CATEGORY_SIZE,
            tagSize: CONST.DEFAULT_TAG_SIZE,
            authorSize: CONST.DEFAULT_AUTHOR_SIZE,
            keywordSize: CONST.DEFAULT_KEYWORD_SIZE,
            personSize: CONST.DEFAULT_PERSON_SIZE,
            locationSize: CONST.DEFAULT_LOCATION_SIZE,
            organizationSize: CONST.DEFAULT_ORGANIZATION_SIZE,
            norpSize: CONST.DEFAULT_NORP_SIZE,
            timeSize: CONST.DEFAULT_TIME_SIZE,
            rosaSize: CONST.DEFAULT_ROSA_SIZE,
            customMetaSize: CONST.DEFAULT_CUSTOM_META_SIZE,
            textFontSize: CONST.DEFAULT_TEXT_FONT_SIZE_MULTIPLIER
        };

        // A mutable reference for ForceGraphConfig to store the GraphInstance.
        // This allows ForceGraphConfig to set the instance and App to access it.
        this.graphInstanceRef = { current: null };

        // Data for other application components (e.g., search, navigation)
        this.appData = {
            allText: [],
        };

        // Collapsibles
        this.collapsibleManagers = {};

        // Immediately start the initialization process when an App instance is created.
        this.init();
    }

    /**
     * Main asynchronous initialization method for the application.
     * It orchestrates component setup, data loading, and event listener registration.
     */
    async init() {
        console.log('App initialization started.');
        // Show loading indicator as soon as possible.
        if (this.dom.loadingDiv) this.dom.loadingDiv.style.display = 'block';

        try {
            // ToDo:
            // Use websockets for UI interface interactions (SPA - Single Page Application)
            // Add client communication and co-working (Websockets)
            //
            //
            //

            this.setupComponents();
            await this.loadInitialData();

            // Set up graph-related components ONLY after graph data is successfully loaded.
            if (this.dom.graphContainer && this.originalGraphData) {
                this.setupGraphComponents();
            }

            //this.connectWebsocket(); // Establish WebSocket connection.

            // Hide loading indicator once everything is loaded.
            if (this.dom.loadingDiv) this.dom.loadingDiv.style.display = 'none';

            // Register global keyboard event listener for graph navigation.
            document.addEventListener('keydown', this.handleKeyDown.bind(this));

        } catch (error) {
            console.error('Fatal error during application startup:', error);
            // Display a user-friendly error message on the page if initialization fails.
            const errorMsg = '<p style="color: red; text-align: center; margin-top: 50px; font-size: 1.2em;">Failed to load essential application data. Please try again later.</p>';
            if (this.dom.loadingDiv) this.dom.loadingDiv.textContent = 'Failed to load application data.';
            if (this.dom.body) this.dom.body.innerHTML = errorMsg; // Or append to a specific error area
        }
    }

    /**
     * Sets up general application components that do not have a direct dependency
     * on the main graph or all initial data being loaded.
     */
    setupComponents() {
        // ThemeToggle manages its own initialization.
        new ThemeToggle();

        // Initialize Collapsible instances for various sections of the UI.
        if (this.dom.collapsibleDivContainer && this.dom.collapsibleToggleInput) {
            this.collapsibleManagers.mainCollapsible = new Collapsible(
                this.dom.collapsibleToggleInput,
                this.dom.collapsibleDivContainer,
                'mainCollapsibleState'
            );
        }

        // Add event listener for the OpenStreetMap (OSM) toggle button.
        if (this.dom.osmToggleButton && this.dom.osmMap) {
            this.dom.osmToggleButton.addEventListener('click', () => this.toggleOSM());
            this.dom.osmMap.style.display = 'none';
        }
    }

    /**
     * Loads all initial data required for the application, including graph data,
     * text content, and blog posts.
     */
    async loadInitialData() {
        try {
            // Attempt to fetch graph data from cache, falling back to API.
            let graphData;
            const graphCacheFilePath = '/static/cache/graph.json';
            const cacheResponse = await fetch(graphCacheFilePath);

            if (!cacheResponse.ok) {
                const apiResponse = await fetch('/api/graph-data');
                if (!apiResponse.ok) {
                    throw new Error(`HTTP error! status: ${apiResponse.status} when fetching graph data.`);
                }
                graphData = await apiResponse.json();
            } else {
                graphData = await cacheResponse.json();
            }

            // Pre-process nodes to calculate connection counts based on links.
            calculateNodeConnections(graphData.nodes, graphData.links);
            this.originalGraphData = graphData; // Store the full, unfiltered graph data.

            // Fetch other core application data concurrently.
            const textData = await Promise.all([this.dataService.getAllText()]);

            console.log(textData)

            this.appData.allText = textData;

            // Initialize components that are dependent on having loaded application data.
            new Navigation(this.appData.allText);
            new Breadcrumbs(window.location.pathname);
            new Search([...this.appData.allText]);

             // Handle dynamic page roll loading based on the current URL path.
            const currentPath = window.location.pathname.endsWith('/') ? window.location.pathname.slice(0, -1) : window.location.pathname;
            const pathSegments = currentPath.split('/').filter(Boolean); // Get non-empty path segments.

            console.log("Raw window.location.pathname:", window.location.pathname);

            // Load a specific page roll.
            // classname: parent_folder_name-page-list
            if (pathSegments.length === 1 && currentPath.endsWith('/')) {
                const parentFolderName = pathSegments[0];
                const pageRollElement = document.getElementById(`${parentFolderName}-page-list`);
                if (pageRollElement) {
                    console.log(pageRollElement);
                    const title = parentFolderName.charAt(0).toUpperCase() + parentFolderName.slice(1);
                    new PageRoll(pageRollElement, this.appData.allText, parentFolderName, title);
                }
            } else if (currentPath === '/' && this.dom.homeFeaturedList) {
                // For the homepage, load a featured list.
                new PageRoll(this.dom.homeFeaturedList, this.appData.allText, '', 'Home Features');
            }

        } catch (error) {
            console.error('Error loading initial data:', error);
            // Propagate the error so the main `init` can catch and display a more general message.
            throw error;
        }
    }

    /**
     * Sets up components that are specifically related to the force-directed graph.
     * This method is called only after `originalGraphData` has been successfully loaded.
     */
    setupGraphComponents() {
        // Initialize the ForceGraph visualization.
        const graphConfig = new ForceGraphConfig(this.dom.graphContainer, this.nodeTypeSizeMultipliers, this.graphInstanceRef);
        graphConfig.init(this.originalGraphData);
        this.graphInstance = this.graphInstanceRef.current;

        // Expose `GraphInstance` globally if legacy parts of your HTML or scripts still rely on it.
        window.GraphInstance = this.graphInstance;

        // Initialize the NodeFilterSearch component, which depends on the graph instance and data.
        this.nodeFilterSearch = new NodeFilterSearch(this.graphInstance, this.originalGraphData);

        // ToDo: Here
        // The HTML uses onclick="filterNodes(...)", so this function MUST be globally accessible.
        window.filterNodes = (filterType) => this.nodeFilterSearch.applyFilter(filterType);

        // Apply an initial filter to the graph (e.g., show all nodes above a certain threshold).
        this.nodeFilterSearch.applyFilter('all');

        // Initialize the MapViewer. Note: `window.locations` is assumed to be available globally
        // from your server-side template (Jinja2). In a pure client-side app, you'd fetch this.
        //MapViewer.init(window.locations, InfoPanel.update.bind(InfoPanel));

        // Attach event listeners for graph-specific UI controls that are NOT handled by inline onclick.
        // Fullscreen Toggle
        if (this.dom.fullscreenToggleBtn) {
            this.dom.fullscreenToggleBtn.addEventListener('click', () => toggleFullScreen(
                this.dom.graphContainer,
                this.dom.header,
                this.dom.footer,
                this.dom.breadcrumbsContainer,
                this.dom.graphHr,
                this.dom.infoPanel,
                this.dom.osmMap
            ));
        }

        // Settings Toggle (already handled by Collapsible, but keeping this for explicit linking)
        if (this.dom.settingsToggleBtn) {
            // This listener is redundant if Collapsible handles it, but ensures direct toggle helper works.
            this.dom.settingsToggleBtn.addEventListener('click', () => toggleSettingsPanel(this.dom.settingsPanel, this.dom.settingsToggleBtn));
        }

        // --- Setup Sliders ---
        this.setupGraphSliders();

        // --- Search filtering integration (already handled by NodeFilterSearch, but ensure input is wired) ---
        if (this.dom.graphSearchInput) {
            let searchTimeout;
            this.dom.graphSearchInput.addEventListener('input', (event) => {
                clearTimeout(searchTimeout);
                const searchTerm = event.target.value.toLowerCase();
                searchTimeout = setTimeout(() => {
                    // NodeFilterSearch.applySearchFilter should handle combining with current type filter
                    this.nodeFilterSearch.applyFilter(searchTerm);
                }, 300); // 300ms debounce
            });
        } else {
            console.error('Search input with ID "graphSearchInput" not found.');
        }
    }

    /**
     * Refreshes the node sizes in the graph. This is called when node size multipliers change.
     */
    refreshNodeSizes() {
        if (this.graphInstance && this.graphInstance.nodeCanvasObject) {
            // Re-render nodes to apply new sizes. This typically means calling
            // a method that triggers a redraw or re-evaluation of node properties.
            // ForceGraph does not have a direct `refreshNodeSizes` method.
            // A common way to force an update is to trigger a simulation tick
            // or re-assign the nodeCanvasObject (if it's a function).
            // For now, we'll reheat and assume the nodeCanvasObject
            // uses the updated `this.nodeTypeSizeMultipliers`.
            this.graphInstance.d3ReheatSimulation(1);
        }
    }

    /**
     * Sets up event listeners for all graph-related sliders.
     * This method is called from `setupGraphComponents`.
     */
    setupGraphSliders() {
        // Helper to setup individual sliders
        const setupSlider = (sliderId, updateCallback, needsReheat = true) => {
            const slider = this.dom[sliderId];
            if (slider) {
                // Set initial slider value based on the current app state
                let initialValue;
                if (sliderId.includes('SizeSilder') || sliderId.includes('customMetaSlider')) {
                    const key = sliderId.replace('Silder', '').replace('Slider', '');
                    initialValue = this.nodeTypeSizeMultipliers[key];
                } else if (sliderId === 'linkStrengthSlider') {
                    initialValue = CONST.DEFAULT_LINK_STRENGTH;
                } else if (sliderId === 'velocityDecaySlider') {
                    initialValue = CONST.DEFAULT_VELOCITY_DECAY;
                } else if (sliderId === 'chargeStrengthSlider') {
                    initialValue = CONST.DEFAULT_CHARGE_STRENGTH;
                } else if (sliderId === 'textFontSizeSlider') {
                    initialValue = this.textFontSizeMultiplier;
                } else if (sliderId === 'linkWidthSlider') {
                    initialValue = CONST.DEFAULT_LINK_WIDTH;
                } else if (sliderId === 'numConnectionsThresholdSlider') {
                    initialValue = CONST.DEFAULT_NUM_CONNECTIONS_THRESHOLD;
                }

                if (initialValue !== undefined) {
                    slider.value = initialValue;
                }


                slider.addEventListener('input', () => {
                    const value = parseFloat(slider.value);
                    updateCallback(value);
                    console.log(`Slider ${sliderId} value:`, value); // Log to confirm value is read

                    // For node size multipliers, also trigger a refresh of node sizes
                    if (sliderId.includes('SizeSilder') || sliderId.includes('customMetaSlider')) {
                        this.refreshNodeSizes();
                    }

                    if (this.graphInstance && needsReheat) {
                        this.graphInstance.d3ReheatSimulation(1);
                    }
                });
            } else {
                console.warn(`Slider with ID "${sliderId}" not found.`);
            }
        };

        // Node Size Sliders
        setupSlider('pageSizeSilder', (value) => this.nodeTypeSizeMultipliers.pageSize = value);
        setupSlider('catgorySizeSilder', (value) => this.nodeTypeSizeMultipliers.categorySize = value);
        setupSlider('tagSizeSilder', (value) => this.nodeTypeSizeMultipliers.tagSize = value);
        setupSlider('authorSizeSilder', (value) => this.nodeTypeSizeMultipliers.authorSize = value);
        setupSlider('keywordSizeSilder', (value) => this.nodeTypeSizeMultipliers.keywordSize = value);
        setupSlider('locationSlider', (value) => this.nodeTypeSizeMultipliers.locationSize = value);
        setupSlider('organizationSlider', (value) => this.nodeTypeSizeMultipliers.organizationSize = value);
        setupSlider('personSlider', (value) => this.nodeTypeSizeMultipliers.personSize = value);
        setupSlider('customMetaSlider', (value) => this.nodeTypeSizeMultipliers.customMetaSize = value);

        // Force Simulation Sliders
        setupSlider('linkStrengthSlider', (value) => {
            if (this.graphInstance) {
                // Assuming ForceGraphConfig or ForceGraph component updates forces based on this global var
                this.graphInstance.d3Force('link').strength(value);
            }
        });
        setupSlider('velocityDecaySlider', (value) => {
            if (this.graphInstance) {
                this.graphInstance.d3VelocityDecay(value);
            }
        });

        // Special case for chargeStrength as it directly modifies a force's strength function
        setupSlider('chargeStrengthSlider', (value) => {
            if (this.graphInstance) {
                this.graphInstance.d3Force('charge').strength(node => value * Math.sqrt(node.numConnections || 1));
            }
        }, true); // Always reheat for charge strength changes

        // Text Size
        setupSlider('textFontSizeSlider', (value) => {
            this.textFontSizeMultiplier = value;
            // ForceGraphConfig's nodeCanvasObject method likely needs to be re-run or simulation reheated
            // This assumes the nodeCanvasObject function directly uses this.textFontSizeMultiplier
            if (this.graphInstance) {
                // Forcing a redraw of nodes by updating nodeCanvasObject to trigger repaint
                // This is a common pattern for ForceGraph if changes aren't picked up automatically.
                // A more robust solution would be for ForceGraph to have a dedicated redrawNodes method.
                const originalNodeCanvasObject = this.graphInstance.nodeCanvasObject();
                this.graphInstance.nodeCanvasObject(originalNodeCanvasObject);
                this.graphInstance.d3ReheatSimulation(1); // Reheat to potentially re-render all nodes
            }
        });

        // Link Width
        setupSlider('linkWidthSlider', (value) => {
            if (this.graphInstance) {
                this.graphInstance.linkWidth(value);
            }
        });

        // Number of Connections Threshold (triggers re-filtering, not just reheat)
        setupSlider('numConnectionsThresholdSlider', (value) => {
            this.nodeFilterSearch.setConnectionThreshold(value);
            // Re-apply the currently active filter to update visibility based on new threshold
            this.nodeFilterSearch.applyFilter(this.nodeFilterSearch.getCurrentFilterType()); // Assuming NodeFilterSearch tracks current filter
        }, false); // Set to false, as the filter application itself should handle updates
    }

    /**
     * Handles global keyboard events, primarily for graph navigation (zoom and pan).
     * @param {KeyboardEvent} event - The keyboard event object.
     */
    handleKeyDown(event) {
        const activeElement = document.activeElement;
        // Check if the graph container or the document body is currently focused.
        const isGraphFocused = this.dom.graphContainer && this.dom.graphContainer.contains(activeElement);
        const isBodyFocused = activeElement === document.body;

        // Exit if the graph instance isn't ready or if focus is on an input field/element
        // where key presses should not control the graph.
        if (!this.graphInstance || (!isGraphFocused && !isBodyFocused)) {
            return;
        }

        const { x: currentX, y: currentY } = this.graphInstance.centerAt();
        const currentZoom = this.graphInstance.zoom();

        let preventDefault = false; // Flag to prevent default browser behavior for handled keys.

        switch (event.key) {
            case '-':
                this.graphInstance.zoom(currentZoom * CONST.ZOOM_DEFAULTS.step, CONST.ZOOM_DEFAULTS.animation);
                preventDefault = true;
                break;
            case '+':
                this.graphInstance.zoom(currentZoom / CONST.ZOOM_DEFAULTS.step, CONST.ZOOM_DEFAULTS.animation);
                preventDefault = true;
                break;
            case 'ArrowUp':
                this.graphInstance.centerAt(currentX, currentY - CONST.PAN_DEFAULTS.step / currentZoom, CONST.PAN_DEFAULTS.animation);
                preventDefault = true;
                break;
            case 'ArrowDown':
                this.graphInstance.centerAt(currentX, currentY + CONST.PAN_DEFAULTS.step / currentZoom, CONST.PAN_DEFAULTS.animation);
                preventDefault = true;
                break;
            case 'ArrowLeft':
                this.graphInstance.centerAt(currentX - CONST.PAN_DEFAULTS.step / currentZoom, currentY, CONST.PAN_DEFAULTS.animation);
                preventDefault = true;
                break;
            case 'ArrowRight':
                this.graphInstance.centerAt(currentX + CONST.PAN_DEFAULTS.step / currentZoom, currentY, CONST.PAN_DEFAULTS.animation);
                preventDefault = true;
                break;
        }

        // If a key was handled, prevent the browser's default action (e.g., scrolling).
        if (preventDefault) {
            event.preventDefault();
        }
    }

    /**
     * Toggles the visibility of the OpenStreetMap (OSM) container.
     * Ideally, more complex map interactions would be within a dedicated `MapManager` class.
     */
    toggleOSM() {
        if (this.dom.osmMap) {
            if (this.dom.osmMap.style.display === 'none') {
                this.dom.osmMap.style.display = 'block';
                // If the MapViewer needs to re-render or resize when visible, trigger it here.
                // e.g., if (this.mapViewer) this.mapViewer.refreshMap();
            } else {
                this.dom.osmMap.style.display = 'none';
            }
        }
    }

    /**
     * Establishes a WebSocket connection to the server.
     * For more complex WebSocket logic (e.g., message routing, reconnection), consider
     * abstracting this into a dedicated `WebSocketService`.
     */
    connectWebsocket() {
        const wsProtocol = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
        const socket = new WebSocket(wsProtocol + window.location.host + '/ws');

        socket.addEventListener('open', function (event) {
            socket.send('Client connected to WebSocket.');
        });

        socket.addEventListener('message', function (event) {
            console.log('Message from WebSocket server:', event.data);
            // Implement logic to handle incoming messages (e.g., update graph, notify user).
        });

        socket.addEventListener('error', function (event) {
            console.error('WebSocket error:', event);
        });

        socket.addEventListener('close', function (event) {
            console.log('WebSocket connection closed:', event.code, event.reason);
            // Implement reconnection logic here if desired.
        });
    }
}
