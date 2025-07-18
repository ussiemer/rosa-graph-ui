// static/js/components/InfoPanel.js
import { getDOMElements } from '../utils/domElements.js'; // Import the function
import { EMOJI_MAP, INFO_PANEL_EXCLUDE_PROPS } from '../utils/constants.js';
import { fetchWikipediaNodeContent } from '../utils/wikipediaAPI.js';

class InfoPanel {
    constructor() {
        // Call getDOMElements to get the object, then access infoPanel
        this.dom = getDOMElements(); // Store all DOM elements
        this.panelElement = this.dom.infoPanel; // Access the specific infoPanel element
        if (!this.panelElement) {
            console.error("InfoPanel: 'info-panel' element not found in the DOM.");
            // Optionally, handle this error more gracefully, e.g., by disabling InfoPanel features
        }
    }

    /**
     * Updates and displays the info panel for a clicked node.
     * @param {Object|null} node - The clicked node object, or null to hide the panel.
     */
    async update(node) {
        if (!this.panelElement) {
            console.warn("InfoPanel element is not available. Cannot update panel.");
            return;
        }

        if (!node) {
            this.panelElement.style.display = 'none';
            return;
        }

        this.panelElement.style.display = 'block';
        const emoji = EMOJI_MAP[node.type] || EMOJI_MAP['default'];

        // Construct the link for post/page type nodes
        const nodePathLink = (node.type === 'post' || node.type === 'page') && node.path
            ? `<a href="${node.path}" target="_self" rel="noopener noreferrer">${node.path}</a>`
            : '';

        let additionalPropertiesHtml = '';
        for (const key in node) {
            if (node.hasOwnProperty(key) && !INFO_PANEL_EXCLUDE_PROPS.includes(key)) {
                let value = node[key];
                if (typeof value === 'object' && value !== null) {
                    value = `<pre>${JSON.stringify(value, null, 2)}</pre>`;
                }
                additionalPropertiesHtml += `<p><strong>${key}:</strong> ${value}</p>`;
            }
        }

        const contentHtml = `
            <button id="close-info-panel" style="
                position: absolute;
                top: 10px;
                right: 10px;
                background: none;
                border: none;
                color: var(--secondary, #333);
                font-size: 1.5em;
                cursor: pointer;
                padding: 0;
                line-height: 1;
                z-index: 1001;
            ">
                &times;
            </button>
            <h2>${emoji} ${node.name}</h2>
            ${nodePathLink ? `<p>${nodePathLink}</p>` : ''}
            ${node.author ? `<p>Author: ${node.author}</p>` : ''}
            <p>Connections: ${node.numConnections}</p>
            <div class="node-content">
                <p>Loading Wikipedia content...</p>
            </div>
            <div class="wikipedia-attribution" style="font-size: 0.8em; margin-top: 15px; color: #666;">
            </div>
            ${additionalPropertiesHtml}
        `;

        this.panelElement.innerHTML = contentHtml;
        this.panelElement.scrollTop = 0;
        // Consider if you really want to scroll the entire window here,
        // or just ensure the panel itself is scrolled to top if it overflows.
        // window.scrollTo({
        //     top: 0,
        //     behavior: 'smooth',
        // });

        const closeButton = document.getElementById('close-info-panel');
        if (closeButton) {
            closeButton.onclick = () => this.hide();
        }

        const nodeContentDiv = this.panelElement.querySelector('.node-content');
        const attributionDiv = this.panelElement.querySelector('.wikipedia-attribution');

        await this._fetchAndDisplayWikipediaContent(node.name, nodeContentDiv, attributionDiv);
    }

    /**
     * Hides the info panel.
     */
    hide() {
        if (this.panelElement) {
            this.panelElement.style.display = 'none';
        }
    }

    /**
     * Fetches and displays Wikipedia content within the info panel.
     * @private
     * @param {string} articleTitle - The title of the Wikipedia article to fetch.
     * @param {HTMLElement} nodeContentDiv - The DOM element to insert the main content into.
     * @param {HTMLElement} attributionDiv - The DOM element to insert the attribution into.
     */
    async _fetchAndDisplayWikipediaContent(articleTitle, nodeContentDiv, attributionDiv) {
        if (!nodeContentDiv || !attributionDiv) {
            console.warn("InfoPanel: Content or attribution divs not found for Wikipedia content.");
            return;
        }

        try {
            const wikiArticle = await fetchWikipediaNodeContent(articleTitle);

            if (wikiArticle.error) {
                nodeContentDiv.innerHTML = `<p>${wikiArticle.extract || 'Could not load Wikipedia content for this item.'}</p>`;
                attributionDiv.innerHTML = '';
            } else {
                let wikipediaHeader = `<h3>Wikipedia Extract: ${wikiArticle.title}`;
                if (wikiArticle.language) {
                    wikipediaHeader += ` (${wikiArticle.language.toUpperCase()})`;
                }
                wikipediaHeader += `</h3>`;
                nodeContentDiv.innerHTML = `${wikipediaHeader}<p>${wikiArticle.extract}</p>`;
                attributionDiv.innerHTML = wikiArticle.attribution;
            }
        } catch (err) {
            console.error("Error fetching Wikipedia content:", err);
            nodeContentDiv.innerHTML = `<p style="color: red;">An unexpected error occurred while fetching Wikipedia content: ${err.message}</p>`;
            attributionDiv.innerHTML = '';
        }
    }
}

export default new InfoPanel(); // Export an instance
