// static/js/components/MapViewer.js
import { getDOMElements } from '../utils/domElements.js'; // Import the function

class MapViewer {
    constructor() {
        this.dom = getDOMElements(); // Call the function to get all DOM elements
        this.mapElement = this.dom.osmMap; // Access the specific osmMap element
        this.map = null;
        this.markers = [];
        this

        if (!this.mapElement) {
            console.error("MapViewer: 'map' element (osmMap) not found in the DOM. Map cannot be initialized.");
            // You might want to throw an error or set a flag here to prevent further map operations.
        }
    }

    /**
     * Initializes the Leaflet map and adds base layers.
     * @param {Array} locationsData - Array of location nodes with lat/lon.
     * @param {Function} onMarkerClickCallback - Callback function to execute when a marker is clicked.
     */
    init(locationsData, onMarkerClickCallback) {
        if (!this.mapElement) {
            console.warn("Map element is not available. Cannot initialize map.");
            return;
        }
        if (this.map) {
            console.warn("Map already initialized. Skipping re-initialization.");
            return;
        }

        // Initialize the map, passing the actual DOM element
        this.map = L.map(this.mapElement, { // Use this.mapElement here
            zoomControl: false
        }).setView([52.5200, 13.4050], 5); // Berlin coordinates: [latitude, longitude], Zoom level: 5 (Europe)

        // Add custom zoom controls to the bottom right
        L.control.zoom({ position: 'bottomright' }).addTo(this.map);

        // Define Base Layers
        const osmStandard = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        });

        const openTopoMap = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
            maxZoom: 17,
            attribution: 'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, <a href="http://viewfinderpanoramas.org">SRTM</a> | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>)'
        });

        const cyclOSM = L.tileLayer('https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png', {
            maxZoom: 20,
            attribution: '<a href="https://github.com/cyclosm/cyclosm-cartocss-style/releases" title="CyclOSM - OpenStreetMap Cycle Map">CyclOSM</a> | &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        });

        const esriWorldImagery = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
        });

        // Add the default base layer to the map (e.g., standard OSM)
        osmStandard.addTo(this.map);

        // Create a base maps object for the layer control
        const baseLayers = {
            "OpenStreetMap": osmStandard,
            "Topography": openTopoMap,
            "Bicycle Map (CyclOSM)": cyclOSM,
            "Esri Sat": esriWorldImagery
        };

        // Add the layer control to the map
        L.control.layers(baseLayers).addTo(this.map);

        this.addMarkers(locationsData, onMarkerClickCallback);
    }

    /**
     * Adds markers to the map for each location.
     * @param {Array} locationsData - Array of location nodes with lat/lon.
     * @param {Function} onMarkerClickCallback - Callback function to execute when a marker is clicked.
     */
    addMarkers(locationsData, onMarkerClickCallback) {
        if (!this.map) {
            console.warn("Map not initialized. Cannot add markers.");
            return;
        }
        // Clear existing markers if any
        this.markers.forEach(marker => marker.remove());
        this.markers = [];

        locationsData.forEach(node => {
            if (node.lat && node.lon) {
                const marker = L.marker([node.lat, node.lon]).addTo(this.map);
                marker.on('click', () => onMarkerClickCallback(node));
                this.markers.push(marker);
            }
        });
    }

    /**
     * Returns the Leaflet map instance.
     * @returns {L.Map} The Leaflet map instance.
     */
    getMapInstance() {
        return this.map;
    }
}

export default new MapViewer(); // Export an instance
