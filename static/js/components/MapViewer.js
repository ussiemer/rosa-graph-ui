// static/js/components/MapViewer.js

// This file has been updated to ensure the map's base tiles
// are loaded as soon as the MapViewer is instantiated.

import { getDOMElements } from '../utils/domElements.js';

class MapViewer {
    /**
     * Initializes the MapViewer. The constructor now directly
     * initializes the Leaflet map and adds the default tile layer.
     * This ensures tiles load on startup without an explicit call to `init`.
     */
    constructor() {
        this.dom = getDOMElements(); // Get all DOM elements
        this.mapElement = this.dom.osmMap; // Access the specific map element
        this.map = null;
        this.markers = [];

        // Check if the map element exists before proceeding
        if (!this.mapElement) {
            console.error("MapViewer: 'map' element (osmMap) not found in the DOM. Map cannot be initialized.");
            return;
        }

        // Initialize the map, passing the actual DOM element
        this.map = L.map(this.mapElement, {
            zoomControl: false // Disable default zoom controls
        }).setView([52.5200, 13.4050], 5); // Set initial view to Berlin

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
        // This is the key change to make tiles load on startup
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

export default new MapViewer(); // Export a new instance of the class
