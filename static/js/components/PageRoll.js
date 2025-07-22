// js/components/PageRoll.js
export class PageRoll {
    /**
     * Builds a list of sub-pages (page roll) for a given parent folder.
     * @param {HTMLElement} targetElement The DOM element to append the page roll to.
     * @param {Array<Object>} allTextData All available text/page data.
     * @param {string} parentFolderName The parent folder name to filter by.
     * @param {string} [title='items'] A title for display, e.g., "Services", "Blog Posts".
     */
    constructor(targetElement, allTextData, parentFolderName, title = 'items') {
        this.targetElement = targetElement;
        this.allTextData = allTextData[0];
        this.parentFolderName = parentFolderName;
        this.title = title;
        this.loadPageRoll();
    }

    loadPageRoll() {
        if (!this.targetElement) {
            return;
        }

        try {
            console.log(this.allTextData);
            const filteredText = this.allTextData.filter(page =>
                page.parent_folder === this.parentFolderName
            ).sort((a, b) => a.title.localeCompare(b.title));

            if (filteredText.length > 0) {
                const ul = document.createElement('ul');
                ul.className = 'page-roll-list';

                filteredText.forEach(page => {
                    const li = document.createElement('li');
                    const a = document.createElement('a');
                    a.href = page.path;
                    a.textContent = page.title;
                    li.appendChild(a);
                    ul.appendChild(li);
                });

                this.targetElement.innerHTML = '';
                this.targetElement.appendChild(ul);
            } else {
                this.targetElement.innerHTML = `<p>No ${this.title.toLowerCase()} found yet.</p>`;
            }
        } catch (error) {
            console.error(`Error loading ${this.title.toLowerCase()} page roll:`, error);
            this.targetElement.innerHTML = `<p>Failed to load ${this.title.toLowerCase()}. Please try again later.</p>`;
        }
    }
}
