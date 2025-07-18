// js/components/Breadcrumbs.js
import { getDOMElements } from '../utils/domElements.js';
import { formatPathSegment } from '../utils/helpers.js';

export class Breadcrumbs {
    constructor(currentPath) {
        this.dom = getDOMElements();
        this.currentPath = currentPath;
        this.generateBreadcrumbs();
    }

    generateBreadcrumbs() {
        if (!this.dom.breadcrumbsContainer) {
            console.warn('Breadcrumbs container not found.');
            return;
        }

        this.dom.breadcrumbsContainer.innerHTML = '';
        const ol = document.createElement('ol');
        ol.classList.add('breadcrumbs');

        const homeLink = document.createElement('a');
        homeLink.href = '/';
        homeLink.textContent = 'Home';
        const homeLi = document.createElement('li');
        homeLi.classList.add('breadcrumb-item');
        homeLi.appendChild(homeLink);
        ol.appendChild(homeLi);

        const pathSegments = this.currentPath.split('/').filter(segment => segment.length > 0);
        let cumulativePath = '';

        pathSegments.forEach((segment, index) => {
            cumulativePath += `/${segment}`;
            const li = document.createElement('li');
            li.classList.add('breadcrumb-item');

            const displaySegment = formatPathSegment(segment);

            if (index === pathSegments.length - 1) {
                li.textContent = displaySegment;
                li.classList.add('current-page');
            } else {
                const link = document.createElement('a');
                link.href = cumulativePath;
                link.textContent = displaySegment;
                li.appendChild(link);
            }
            ol.appendChild(li);
        });
        this.dom.breadcrumbsContainer.appendChild(ol);
    }
}
