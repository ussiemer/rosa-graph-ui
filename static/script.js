class App {
    constructor() {
        this.dom = this.getDOMElements();
        this.data = {
            alltext: [],
            allPosts: [],
            filteredPosts: [],
        };
        this.geocache = false;
        this.collapsibles = {};
        this.init();
    }

    // --- DOM Element Selection ---
    getDOMElements() {
        return {
            mainNav: document.getElementById('mainNav'),
            categoryFilterContainer: document.getElementById('categoryFilterContainer'),
            themeToggleButton: document.getElementById('themeToggleButton'),
            postsListContainer: document.getElementById('postsList'),
            body: document.body,
            breadcrumbsContainer: document.getElementById('breadcrumbs-container'),
            collapsibleDivContainer: document.getElementById('myCollapsibleDiv'),
            collapsibleToggleInput: document.getElementById('toggleCollapsible'),
            searchInput: document.getElementById('searchInput'),
            searchResultsContainer: document.getElementById('searchResults'),
            servicesPageRoll: document.getElementById('service-text-list'),
            primaryCollapsibleToggle: document.getElementById('toggleCollapsible'),
            primaryCollapsibleContent: document.getElementById('myCollapsibleDiv'),
            osmToggleButton: document.getElementById('osmToggleButton'),
            osmmap: document.getElementById('map'),

        };
    }

    // --- Helper Functions ---
    createMenuItem(href, textContent) {
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.textContent = textContent;

        // Add an event listener to handle navigation
        button.addEventListener('click', () => {
            window.location.href = href;
        });

        li.appendChild(button);
        return li;
    }

    // Utility for fetching data from an API (still needed for text/posts)
    async fetchData(url, errorMessage) {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status} for ${url}`);
            }
            return await response.json();
        } catch (error) {
            console.error(`Error fetching ${errorMessage}:`, error);
            throw error;
        }
    }

    // --- Theme Toggling ---
    applyTheme(isDarkMode) {
        if (isDarkMode) {
            this.dom.body.classList.add('dark-theme');
            localStorage.setItem('theme', 'dark');
        } else {
            this.dom.body.classList.remove('dark-theme');
            localStorage.setItem('theme', 'light');
        }
        console.log(`Theme applied: ${isDarkMode ? 'dark' : 'light'}`);
    }

    setInitialTheme() {
        const storedTheme = localStorage.getItem('theme');
        if (storedTheme) {
            this.applyTheme(storedTheme === 'dark');
        } else {
            const prefersDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
            this.applyTheme(prefersDarkMode);
        }
    }

    toggleTheme() {
        const isCurrentlyDark = this.dom.body.classList.contains('dark-theme');
        this.applyTheme(!isCurrentlyDark);
    }

    async toggleOSM() {
        if(this.dom.osmmap.style.display === 'none'){
            this.dom.osmmap.style.display = 'block'
            // ToDo: Put var to browser storage
            if(this.geocache == false ){
                const geocache = await fetch('/api/geolocation?=node_id')
            }
            if (!geocache.ok){
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            else{
                // geolocations
                this.geocache = True;
            }
        }
        else
        {
            this.dom.osmmap.style.display = 'none'
        }
    }

    // --- Collapsible Div Persistence ---
    saveCollapsibleState() {
        if (this.dom.collapsibleToggleInput) {
            const state = this.dom.collapsibleToggleInput.checked ? 'expanded' : 'collapsed';
            localStorage.setItem('collapsibleDivState', state);
            console.log('Collapsible state saved:', state);
        }
    }

    loadCollapsibleState() {
        if (this.dom.collapsibleToggleInput) {
            const savedState = localStorage.getItem('collapsibleDivState');
            this.dom.collapsibleToggleInput.checked = (savedState === 'expanded');
            console.log('Collapsible state loaded:', savedState || 'default (collapsed)');
        }
    }

    // --- Building the MAIN NAVIGATION elements including sub-menus ---
    buildNavigationMenu(navItems) {
        if (!this.dom.mainNav) {
            console.error('Navigation container not found.');
            return;
        }

        this.dom.mainNav.innerHTML = '';
        const ulElement = document.createElement('ul');
        ulElement.classList.add('navigation-list');

        const allMenuItems = [];
        const renderedPaths = new Set();

        // 2. Add Dynamic Navigation Items to the combined array
        navItems.forEach(item => {
            const linkHref = item.path;

            if (!item || !linkHref) {
                if (item) console.warn('Skipping malformed dynamic navigation item:', item);
                return;
            }

            const linkText = item.title ||
                item.name.replace(/-/g, ' ')
                .split(' ')
                .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                .join(' ');

            allMenuItems.push({
                path: linkHref,
                text: linkText,
                parent_folder: item.parent_folder,
                order: item.order,
                isStatic: false
            });
        });

        // 3. Sort all items in the combined array
        allMenuItems.sort((a, b) => {
            // Primary sort: parent_folder (group items by folder)
            const pfA = a.parent_folder || '';
            const pfB = b.parent_folder || '';

            if (pfA < pfB) return -1;
            if (pfA > pfB) return 1;

            // Secondary sort: Custom 'order' property
            // This is where Sitemap's high order will take effect
            const orderA = typeof a.order === 'number' ? a.order : Infinity;
            const orderB = typeof b.order === 'number' ? b.order : Infinity;
            if (orderA !== orderB) return orderA - orderB;

            // Tertiary sort: Alphabetical by text content
            return a.text.localeCompare(b.text);
        });

        // 4. Process Sorted Combined Items and Append to DOM
        let currentParentFolder = null;

        allMenuItems.forEach(item => {
            // Handle folder headings for dynamic content
            if (!item.isStatic && item.parent_folder && item.parent_folder !== currentParentFolder) {
                const folderDisplayName = item.parent_folder
                    .split('/')
                    .pop()
                    .replace(/-/g, ' ')
                    .split(' ')
                    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                    .join(' ');

                const folderRootItem = allMenuItems.find(navItem =>
                    !navItem.isStatic && navItem.parent_folder === item.parent_folder && navItem.path === `/${item.parent_folder}/`
                );

                const headingLiElement = document.createElement('li');
                headingLiElement.classList.add('nav-folder-heading');

                if (folderRootItem) {
                    const headingAnchorElement = document.createElement('a');
                    headingAnchorElement.href = folderRootItem.path;
                    headingAnchorElement.textContent = folderDisplayName;
                    headingLiElement.appendChild(headingAnchorElement);
                    renderedPaths.add(folderRootItem.path);
                } else {
                    headingLiElement.textContent = folderDisplayName;
                }
                ulElement.appendChild(headingLiElement);
                currentParentFolder = item.parent_folder;
            } else if (!item.parent_folder && currentParentFolder !== null) {
                currentParentFolder = null;
            }

            // Add the individual menu item
            if (!renderedPaths.has(item.path)) {
                const menuItem = this.createMenuItem(item.path, item.text);

                if (item.parent_folder) {
                    menuItem.classList.add('nav-sub-item');
                }
                ulElement.appendChild(menuItem);
                renderedPaths.add(item.path);
            }
        });

        this.dom.mainNav.appendChild(ulElement);
    }

    // -- Loas page roll
    async loadPageRoll(targetElement, parentFolderName, title = 'text') {
        // Use the DOM element directly, so we don't need to get it by ID again
        if (!targetElement) {
            return;
        }

        try {
            // Use the already fetched alltext data, no need to refetch
            const text = this.data.alltext;

            // Filter text that are direct children of the specified parent folder
            // and are not the 'index' page of that folder itself.
            const filteredtext = text.filter(page =>
                page.parent_folder === parentFolderName && page.name !== 'index'
            ).sort((a, b) => a.title.localeCompare(b.title)); // Sort alphabetically by title

            if (filteredtext.length > 0) {
                const ul = document.createElement('ul');
                ul.className = 'page-roll-list';

                filteredtext.forEach(page => {
                    const li = document.createElement('li');
                    const a = document.createElement('a');
                    a.href = page.path;
                    a.textContent = page.title;
                    li.appendChild(a);
                    ul.appendChild(li);
                });

                targetElement.innerHTML = '';
                targetElement.appendChild(ul);
            } else {
                targetElement.innerHTML = `<p>No ${title.toLowerCase()} found yet.</p>`;
            }
        } catch (error) {
            console.error(`Error loading ${title.toLowerCase()} page roll:`, error);
            targetElement.innerHTML = `<p>Failed to load ${title.toLowerCase()}. Please try again later.</p>`;
        }
    }

    // --- Breadcrumbs ---
    generateBreadcrumbs(currentPath) {
        if (!this.dom.breadcrumbsContainer) {
            console.warn('Breadcrumbs container not found.');
            return;
        }

        this.dom.breadcrumbsContainer.innerHTML = '';
        const ol = document.createElement('ol');
        ol.classList.add('breadcrumbs');

        // Make 'Home' always clickable, linking to the root
        const homeLink = document.createElement('a');
        homeLink.href = '/';
        homeLink.textContent = 'Home';
        const homeLi = document.createElement('li');
        homeLi.classList.add('breadcrumb-item');
        homeLi.appendChild(homeLink); // Append the link to the list item
        ol.appendChild(homeLi);

        const pathSegments = currentPath.split('/').filter(segment => segment.length > 0);
        let cumulativePath = '';

        pathSegments.forEach((segment, index) => {
            cumulativePath += `/${segment}`;
            const li = document.createElement('li');
            li.classList.add('breadcrumb-item');

            const displaySegment = segment
                .replace(/-/g, ' ')
                .split(' ')
                .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                .join(' ');

            // All segments except the very last one should be clickable links
            if (index === pathSegments.length - 1) {
                // This is the current page, so it's not a link
                li.textContent = displaySegment;
                li.classList.add('current-page');
            } else {
                // This is an intermediate path, make it a clickable link
                const link = document.createElement('a');
                link.href = cumulativePath;
                link.textContent = displaySegment;
                li.appendChild(link);
            }
            ol.appendChild(li);
        });
        this.dom.breadcrumbsContainer.appendChild(ol);
    }

    // --- Client search
    performClientSideSearch(query) {
        const lowerCaseQuery = query.toLowerCase();
        let searchResults = [];

        if (lowerCaseQuery.length < 2) {
            this.dom.searchResultsContainer.innerHTML = '';
            return;
        }

        // Filter both text and posts
        // Combine all relevant content (text and posts) into one array for searching
        const allSearchableContent = [
            ...this.data.alltext,
            ...this.data.allPosts
        ];

        searchResults = allSearchableContent.filter(item => {
            const titleMatch = item.title?.toLowerCase().includes(lowerCaseQuery);
            const descriptionMatch = item.description?.toLowerCase().includes(lowerCaseQuery);
            const contentMatch = item.content?.toLowerCase().includes(lowerCaseQuery);
            const tagsMatch = item.tags?.some(tag => tag.toLowerCase().includes(lowerCaseQuery));
            const categoriesMatch = item.categories?.some(cat => cat.toLowerCase().includes(lowerCaseQuery));

            return titleMatch || descriptionMatch || contentMatch || tagsMatch || categoriesMatch;
        });

        this.displayClientSideSearchResults(searchResults, lowerCaseQuery); // Pass query for highlighting
    }

    displayClientSideSearchResults(results, query) {
        if (!this.dom.searchResultsContainer) return;

        this.dom.searchResultsContainer.innerHTML = ''; // Clear previous results

        if (results.length === 0) {
            this.dom.searchResultsContainer.innerHTML = '<p>No matching text or posts found.</p>';
            return;
        }

        const ul = document.createElement('ul');
        ul.classList.add('search-results-list');

        results.forEach(item => {
            const li = document.createElement('li');
            li.classList.add('search-result-item');

            const itemType = item.type === 'post' ? 'Blog Post' : 'Page';
            const typeClass = item.type === 'post' ? 'result-post' : 'result-page';

            let snippet = '';
            // Basic snippet generation - prioritize description, then content, then title
            if (item.description) {
                snippet = item.description;
            } else if (item.content) {
                const snippetLength = 777;
                const queryIndex = item.content.toLowerCase().indexOf(query);
                if (queryIndex !== -1) {
                    const start = Math.max(0, queryIndex - (snippetLength / 2));
                    const end = Math.min(item.content.length, start + snippetLength);
                    snippet = item.content.substring(start, end) + '...';
                } else {
                    snippet = item.content.substring(0, snippetLength) + '...';
                }
            } else {
                snippet = item.title;
            }

            // Simple highlighting
            const highlightText = (text, q) => {
                if (!text || !q) return text;
                const regex = new RegExp(`(${q})`, 'gi');
                return text.replace(regex, '<mark>$1</mark>');
            };

            li.innerHTML = `
                <a href="${item.path}">
                    <h3 class="${typeClass}">${highlightText(item.title, query)}</h3>
                    <p class="search-type">${itemType}</p>
                    <p class="search-snippet">${highlightText(snippet, query)}</p>
                </a>
            `;
            ul.appendChild(li);
        });
        this.dom.searchResultsContainer.appendChild(ul);
    }

    // --- Initialize the Application ---
    async init() {
        console.log('App initialized.');

        // Set initial theme based on local storage or system preference
        this.setInitialTheme();

        // Load collapsible state
        this.loadCollapsibleState();

        // Event Listeners
        if (this.dom.themeToggleButton) {
            this.dom.themeToggleButton.addEventListener('click', () => this.toggleTheme());
        }

        if (this.dom.collapsibleToggleInput) {
            this.dom.collapsibleToggleInput.addEventListener('change', () => this.saveCollapsibleState());
        }

        if (this.dom.searchInput) {
            this.dom.searchInput.addEventListener('input', (event) => {
                this.performClientSideSearch(event.target.value);
            });
        }

        // Fetch text and posts data concurrently
        try {
            const [textData, postsData] = await Promise.all([
                this.fetchData('/text.json', 'text')
            ]);
            this.data.alltext = textData;

            // Build Navigation Menu (needs alltext for dynamic entries)
            this.buildNavigationMenu(this.data.alltext);

            // Load Page Roll (e.g., for Services page)
            if (this.dom.servicesPageRoll) {
                const currentPath = window.location.pathname.endsWith('/') ? window.location.pathname.slice(0, -1) : window.location.pathname;
                const pathSegments = currentPath.split('/').filter(Boolean);
                const parentFolder = pathSegments[pathSegments.length - 1];
                if (parentFolder) {
                    this.loadPageRoll(this.dom.servicesPageRoll, parentFolder, 'Services');
                }
            }

        } catch (error) {
            console.error('Failed to load initial data:', error);
            // Display a user-friendly message on the page if data fetching fails for critical components
            if (this.dom.mainNav) this.dom.mainNav.innerHTML = '<p>Failed to load navigation. Please try again.</p>';
            if (this.dom.postsListContainer) this.dom.postsListContainer.innerHTML = '<p>Failed to load posts. Please try again.</p>';
            if (this.dom.categoryFilterContainer) this.dom.categoryFilterContainer.innerHTML = '<p>Failed to load categories.</p>';
        }

        // Generate Breadcrumbs
        const currentPath = window.location.pathname;
        this.generateBreadcrumbs(currentPath);
    }

    // Websocket connections
    async connectWebsocket() {
        // Determine the correct WebSocket protocol to use
        const wsProtocol = window.location.protocol === 'https:' ? 'wss://' : 'ws://';

        // Create WebSocket connection
        const socket = new WebSocket(wsProtocol + window.location.host + '/ws');

        // Connection opened
        socket.addEventListener('open', function (event) {
            socket.send('client connected...'); // Send a message to the server
        });

        // Listen for messages
        socket.addEventListener('message', function (event) {
            console.log('Message from server ', event.data);
            //document.getElementById('messages').innerHTML += event.data;
        });
    }

    // --- Core Application Initialization ---
    async initApp() {
        try {
            this.data.alltext = await this.fetchData('/api/text', 'text data');

            this.buildNavigationMenu(this.data.alltext);
            this.generateBreadcrumbs(window.location.pathname);
            this.loadCollapsibleState();

            // Dynamic Page Roll Loading
            const currentPath = window.location.pathname;
            const pathSegments = currentPath.split('/').filter(segment => segment.length > 0);

            // Determine if the current page is a "folder index" page (e.g., /services/, /products/)
            // A simple heuristic: if the path has one segment and ends with '/', it's a root folder.
            // Or if it's the root itself '/'
            if (pathSegments.length === 1 && currentPath.endsWith('/')) {
                const parentFolderName = pathSegments[0]; // e.g., 'services', 'products'
                const pageRollElement = document.getElementById(`${parentFolderName}-page-list`);

                if (pageRollElement) {
                    // Dynamically set the title for the loading message
                    const title = parentFolderName.charAt(0).toUpperCase() + parentFolderName.slice(1);
                    this.loadPageRoll(pageRollElement, parentFolderName, title);
                }
            } else if (currentPath === '/') {
                // Handle the root path as a special case if it has a page roll.
                // For instance, if your homepage has a roll of "featured" content.
                // You'd need a div like <div id="home-featured-list"></div> and relevant markdown.
                const homePageRollElement = document.getElementById('home-featured-list');
                if (homePageRollElement) {
                    this.loadPageRoll(homePageRollElement, '', 'Home Features'); // An empty parent folder for root text
                }
            }

            if (this.dom.postsListContainer) {
                this.buildBlogPostsList(this.data.filteredPosts); // Use filteredPosts initially
                this.buildCategoryFilter(this.data.allPosts, (cat, items) => {
                    const filtered = this.filterItemsByCategory(cat, items);
                    this.data.filteredPosts = filtered; // Update filtered posts for category
                    this.buildBlogPostsList(this.data.filteredPosts); // Re-display
                });
            } else if (this.dom.categoryFilterContainer) {
                // If on a page that doesn't have postsListContainer but has a category filter (e.g., if you add page categories)
                this.buildCategoryFilter(this.data.alltext, (cat, items) => {
                    const filtered = this.filterItemsByCategory(cat, items);
                    console.log('Category filter applied to text:', filtered);
                });
            }

        } catch (error) {
            console.error('App initialization failed:', error);
            const errorMsg = '<p style="color: red;">Content could not be loaded.</p>';
            if (this.dom.mainNav) this.dom.mainNav.innerHTML = errorMsg;
            if (this.dom.categoryFilterContainer) this.dom.categoryFilterContainer.innerHTML = errorMsg;
            if (this.dom.postsListContainer) this.dom.postsListContainer.innerHTML = errorMsg;
            if (this.dom.breadcrumbsContainer) this.dom.breadcrumbsContainer.innerHTML = errorMsg;
            if (this.dom.searchResultsContainer) this.dom.searchResultsContainer.innerHTML = errorMsg;
            const currentPath = window.location.pathname;
            const pathSegments = currentPath.split('/').filter(segment => segment.length > 0);
            if (pathSegments.length === 1 && currentPath.endsWith('/')) {
                const parentFolderName = pathSegments[0];
                const pageRollElement = document.getElementById(`${parentFolderName}-page-list`);
                if (pageRollElement) pageRollElement.innerHTML = errorMsg;
            }
            // Add other specific error handlers if your page roll IDs don't follow this pattern
            if (this.dom.servicesPageRoll) this.dom.servicesPageRoll.innerHTML = errorMsg;
        }
    }

    // --- Event Listeners and Initial Setup ---
    addEventListeners() {
        this.setInitialTheme();
        this.dom.osmmap.style.display = 'none';

        if (this.dom.primaryCollapsibleToggle && this.dom.primaryCollapsibleContent) {
            this.collapsibles.myCollapsible = new Collapsible(
                this.dom.primaryCollapsibleToggle,
                this.dom.primaryCollapsibleContent,
                'collapsibleDivState',
                false
            );
        } else {
             console.warn('Primary collapsible elements not found for initialization.');
        }

        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', event => {
            if (!localStorage.getItem('theme')) {
                this.applyTheme(event.matches);
            }
        });

        if (this.dom.themeToggleButton) {
            this.dom.themeToggleButton.addEventListener('click', () => this.toggleTheme());
        }

        if (this.dom.osmToggleButton) {
            this.dom.osmToggleButton.addEventListener('click', () => this.toggleOSM());
        }

        if (this.dom.collapsibleToggleInput) {
            this.dom.collapsibleToggleInput.addEventListener('change', () => this.saveCollapsibleState());
        }

        if (this.dom.settingsToggleInput) {
            this.dom.settingsToggleInput.addEventListener('change', () => this.saveCollapsibleState());
        }

        // --- Search Input Listener ---
        if (this.dom.searchInput) {
            this.dom.searchInput.addEventListener('keyup', () => {
                this.performClientSideSearch(this.dom.searchInput.value);
            });
        }
    }

    // Main entry point for the App class
    init() {
        this.addEventListeners();
        this.initApp();
    }
}

// Reuseable class to collapse content
class Collapsible {
    /**
     * Creates an instance of Collapsible.
     * @param {HTMLElement} toggleElement The input (checkbox) or button that toggles the collapsible.
     * @param {HTMLElement} contentElement The div or section that expands/collapses.
     * @param {string} storageKey A unique key for localStorage to save the state of this specific collapsible.
     * @param {boolean} [initialStateExpanded=false] Optional. If true, the collapsible will be expanded by default when no saved state is found.
     */
    constructor(toggleElement, contentElement, storageKey, initialStateExpanded = false) {
        if (!toggleElement || !contentElement || !storageKey) {
            console.error('Collapsible: Missing required elements or storage key.', { toggleElement, contentElement, storageKey });
            return;
        }

        this.toggleElement = toggleElement;
        this.contentElement = contentElement;
        this.storageKey = storageKey;
        this.initialStateExpanded = initialStateExpanded;

        this.init();
    }

    init() {
        this.loadState();
        this.toggleElement.addEventListener('change', this.saveState.bind(this));
        // If it's a button, use 'click' listener instead of 'change'
        // if (this.toggleElement.tagName === 'BUTTON') {
        //     this.toggleElement.addEventListener('click', this.toggle.bind(this));
        // } else { // Assume it's a checkbox or similar input
        //     this.toggleElement.addEventListener('change', this.saveState.bind(this));
        // }
    }

    /**
     * Saves the current state (expanded/collapsed) to local storage.
     */
    saveState() {
        const state = this.toggleElement.checked ? 'expanded' : 'collapsed';
        localStorage.setItem(this.storageKey, state);
        console.log(`Collapsible state for '${this.storageKey}' saved:`, state);
    }

    /**
     * Loads the saved state from local storage and applies it.
     * If no state is saved, applies the initial state.
     */
    loadState() {
        const savedState = localStorage.getItem(this.storageKey);
        if (savedState) {
            this.toggleElement.checked = (savedState === 'expanded');
            console.log(`Collapsible state for '${this.storageKey}' loaded:`, savedState);
        } else {
            this.toggleElement.checked = this.initialStateExpanded;
            console.log(`Collapsible state for '${this.storageKey}' default to:`, this.initialStateExpanded ? 'expanded' : 'collapsed');
        }
        // Immediately apply the visual state based on checkbox checked status
        this.updateContentVisibility();
    }

    /**
     * Toggles the collapsible content visibility (useful if using a button instead of checkbox).
     */
    toggle() {
        this.toggleElement.checked = !this.toggleElement.checked;
        this.saveState(); // Save the new state
        this.updateContentVisibility(); // Update visual state
    }

    /**
     * Updates the content element's visibility based on the toggle element's checked state.
     * This method is implicitly called by the checkbox's default behavior if using CSS `:checked` pseudo-class.
     * However, explicitly calling it ensures consistency, especially if not relying solely on CSS.
     */
    updateContentVisibility() {
        if (this.toggleElement.checked) {
            this.contentElement.style.display = 'block'; // Or 'grid', 'flex', based on your CSS
        } else {
            this.contentElement.style.display = 'none';
        }
    }
}

// Instantiate the App when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    new App();
});
