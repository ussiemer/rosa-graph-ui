// static/js/utils/helpers.js
import { NODE_SIZE_BASE } from './constants.js';

/**
 * Calculates the number of connections for each node.
 * @param {Array} nodes - Array of nodes.
 * @param {Array} links - Array of links.
 */
export function calculateNodeConnections(nodes, links) {
    nodes.forEach(node => {
        node.numConnections = links.filter(
            link => link.source === node.id || link.target === node.id
        ).length;
    });
}

/**
 * Delays execution for a given number of milliseconds.
 * @param {number} ms - The number of milliseconds to delay.
 * @returns {Promise<void>} A promise that resolves after the delay.
 */
export function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Determines the node size based on connections and global scale,
 * and the specific node type size multipliers.
 * @param {Object} node - The current node object.
 * @param {Object} typeSizeMultipliers - Object with multipliers for different node types.
 * @returns {number} The calculated node size.
 */
export function calculateNodeDisplaySize(node, typeSizeMultipliers) {
    let size = NODE_SIZE_BASE;
    if (node.numConnections) {
        size = NODE_SIZE_BASE * (node.numConnections * 0.077);
    }
    let baseSize = Math.max(size, NODE_SIZE_BASE);

    // Apply type-specific multiplier
    const typeMultiplier = typeSizeMultipliers[node.type + 'Size'] || 1; // Default to 1 if not found
    return baseSize * typeMultiplier;
}

/**
 * Toggles the fullscreen mode of the graph container and related DOM elements.
 * @param {HTMLElement} graphContainer - The graph container element.
 * @param {HTMLElement} header - The header element.
 * @param {HTMLElement} footer - The footer element.
 * @param {HTMLElement} breadcrumbs - The breadcrumbs element.
 * @param {HTMLElement} graphhr - The hr element related to the graph.
 * @param {HTMLElement} infoPanel - The info panel element.
 * @param {HTMLElement} mapContainer - The map container element.
 */
export async function toggleFullScreen(graphContainer, header, footer, breadcrumbs, graphhr, infoPanel, mapContainer) {
    if (graphContainer) {
        graphContainer.classList.toggle('fullscreen');
    }
    header.classList.toggle('display-none');
    footer.classList.toggle('display-none');
    breadcrumbs.classList.toggle('display-none');
    graphhr.classList.toggle('display-none');
    infoPanel.classList.toggle('menu-fullscreen');
    mapContainer.classList.toggle('topMargin');
}

/**
 * Toggles the visibility of the settings panel.
 * @param {HTMLElement} settingsPanel - The settings panel element.
 * @param {HTMLElement} settingsToggleBtn - The settings toggle button element.
 */
export async function toggleSettingsPanel(settingsPanel, settingsToggleBtn) {
    if (settingsPanel.style.display === 'block') {
        settingsPanel.style.display = 'none';
        settingsToggleBtn.textContent = '⚙';
    } else {
        settingsPanel.style.display = 'block';
        settingsToggleBtn.textContent = '⚙';
    }
}

export const createMenuItem = (href, textContent) => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.textContent = textContent;
    button.addEventListener('click', () => {
        window.location.href = href;
    });
    li.appendChild(button);
    return li;
};

export const formatPathSegment = (segment) => {
    return segment
        .replace(/-/g, ' ')
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
};

export const highlightText = (text, query) => {
    if (!text || !query) return text;
    const regex = new RegExp(`(${query})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
};
