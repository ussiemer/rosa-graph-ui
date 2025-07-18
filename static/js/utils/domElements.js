// static/js/utils/domElements.js

export function getDOMElements() {
    return {
        // --- General Application Elements ---
        mainNav: document.getElementById('mainNav'),
        categoryFilterContainer: document.getElementById('categoryFilterContainer'),
        themeToggleButton: document.getElementById('themeToggleButton'),
        postsListContainer: document.getElementById('postsList'),
        body: document.body,
        // Consolidated breadcrumbs: Use a single, clear name
        breadcrumbsContainer: document.getElementById('breadcrumbs-container'),
        collapsibleDivContainer: document.getElementById('myCollapsibleDiv'),
        collapsibleToggleInput: document.getElementById('toggleCollapsible'),
        searchInput: document.getElementById('searchInput'),
        searchResultsContainer: document.getElementById('searchResults'),
        servicesPageRoll: document.getElementById('service-text-list'),
        header: document.querySelector('header'),
        footer: document.querySelector('footer'),
        // Assuming this is for a specific homepage feature list
        homeFeaturedList: document.getElementById('home-featured-list'),

        // --- Graph-Related Elements ---
        graphContainer: document.getElementById('graph-container'),
        loadingDiv: document.querySelector('.graph-loading'),
        infoPanel: document.getElementById('info-panel'),
        fullscreenToggleBtn: document.getElementById('fullscreenToggleBtn'),
        settingsPanel: document.getElementById('settingsPanel'),
        settingsToggleBtn: document.getElementById('settingsToggleBtn'),
        graphSearchInput: document.getElementById('graphSearchInput'),
        // Corrected to camelCase for consistency
        graphHr: document.getElementById('graphhr'),

        // --- Map-Related Elements ---
        osmToggleButton: document.getElementById('osmToggleButton'),
        // Consolidated map elements: Use a single, clear name for the map container
        osmMap: document.getElementById('map'),

        // Placeholder for settingsToggleInput if it's separate from settingsToggleBtn
        // If 'mySettingsDiv' is toggled by 'settingsToggleBtn', then you likely don't need this.
        // If it's a *separate* input that toggles a *separate* collapsible, then keep it.
        // settingsToggleInput: document.getElementById('toggleSettingsCollapsible'),
    };
}
