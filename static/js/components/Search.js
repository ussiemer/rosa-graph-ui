// js/components/Search.js
import { getDOMElements } from '../utils/domElements.js';
import { highlightText } from '../utils/helpers.js';

export class Search {
    constructor(allSearchableContent) {
        this.dom = getDOMElements();
        this.allSearchableContent = allSearchableContent; // Combined allText and allPosts
        this.init();
    }

    init() {
        if (this.dom.searchInput) {
            this.dom.searchInput.addEventListener('input', (event) => {
                this.performClientSideSearch(event.target.value);
            });
        }
    }

    performClientSideSearch(query) {
        const lowerCaseQuery = query.toLowerCase();
        let searchResults = [];

        if (lowerCaseQuery.length < 2) {
            if (this.dom.searchResultsContainer) {
                this.dom.searchResultsContainer.innerHTML = '';
            }
            return;
        }

        searchResults = this.allSearchableContent.filter(item => {
            const titleMatch = item.title?.toLowerCase().includes(lowerCaseQuery);
            const descriptionMatch = item.description?.toLowerCase().includes(lowerCaseQuery);
            const contentMatch = item.content?.toLowerCase().includes(lowerCaseQuery);
            const tagsMatch = item.tags?.some(tag => tag.toLowerCase().includes(lowerCaseQuery));
            const categoriesMatch = item.categories?.some(cat => cat.toLowerCase().includes(lowerCaseQuery));

            return titleMatch || descriptionMatch || contentMatch || tagsMatch || categoriesMatch;
        });

        this.displayClientSideSearchResults(searchResults, lowerCaseQuery);
    }

    displayClientSideSearchResults(results, query) {
        if (!this.dom.searchResultsContainer) return;

        this.dom.searchResultsContainer.innerHTML = '';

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
}
