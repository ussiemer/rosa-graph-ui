// static/js/utils/domElements.js

export function getDOMElements() {
    return {
        // --- General Application Elements ---
        mainNav: document.getElementById('mainNav'),
        themeToggleButton: document.getElementById('themeToggleButton'),
        body: document.body,

        // Consolidated breadcrumbs: Use a single, clear name
        breadcrumbsContainer: document.getElementById('breadcrumbs-container'),
        collapsibleDivContainer: document.getElementById('collapsible-container'),
        collapsibleToggleInput: document.getElementById('toggleCollapsible'),
        searchInput: document.getElementById('searchInput'),
        searchResultsContainer: document.getElementById('searchResults'),

        servicesPageRoll: document.getElementById('service-text-list'),

        header: document.querySelector('header'),
        footer: document.querySelector('footer'),

        // --- Graph-Related Elements ---
        graphContainer: document.getElementById('graph-container'),
        loadingDiv: document.querySelector('.graph-loading'),
        infoPanel: document.getElementById('info-panel'),
        fullscreenToggleBtn: document.getElementById('fullscreenToggleBtn'),
        toggle: document.getElementById('toggle'),
        settingsPanel: document.getElementById('settingsPanel'),
        settingsToggleBtn: document.getElementById('settingsToggleBtn'),
        graphSearchInput: document.getElementById('graphSearchInput'),

        // Corrected to camelCase for consistency
        graphHr: document.getElementById('graphhr'),

        // --- Map-Related Elements ---
        osmToggleButton: document.getElementById('osmToggleButton'),
        // Consolidated map elements: Use a single, clear name for the map container
        osmMap: document.getElementById('map'),

        // Sliders
        pageSizeSilder: document.getElementById('pageSizeSilder'), // Ensure this ID exists in HTML
        catgorySizeSilder: document.getElementById('catgorySizeSilder'),
        tagSizeSilder: document.getElementById('tagSizeSilder'),
        authorSizeSilder: document.getElementById('authorSizeSilder'),
        keywordSizeSilder: document.getElementById('keywordSizeSilder'),
        locationSlider: document.getElementById('locationSlider'),
        organizationSlider: document.getElementById('organizationSlider'),
        personSlider: document.getElementById('personSlider'),
        customMetaSlider: document.getElementById('customMetaSlider'),
        linkStrengthSlider: document.getElementById('linkStrengthSlider'),
        velocityDecaySlider: document.getElementById('velocityDecaySlider'),
        chargeStrengthSlider: document.getElementById('chargeStrengthSlider'),
        textFontSizeSlider: document.getElementById('textFontSizeSlider'),
        linkWidthSlider: document.getElementById('linkWidthSlider'),
        numConnectionsThresholdSlider: document.getElementById('numConnectionsThresholdSlider'),
    };
}
