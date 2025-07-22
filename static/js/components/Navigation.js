// js/components/Navigation.js
import { getDOMElements } from '../utils/domElements.js';
import { formatPathSegment } from '../utils/helpers.js';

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

export class Navigation {
    constructor(navItems) {
        this.dom = getDOMElements();
        this.navItems = navItems;
        this.buildNavigationMenu();
    }

    buildNavigationMenu() {
        if (!this.dom.mainNav) {
            console.error('Navigation container not found.');
            return;
        }

        this.dom.mainNav.innerHTML = '';
        const ulElement = document.createElement('ul');
        ulElement.classList.add('navigation-list');

        const allMenuItems = [];
        const renderedPaths = new Set();
        //console.log(this.navItems);
        this.navItems[0].forEach(item => {
            //console.log(item);
            const linkHref = item.path;
            const linkText = item.title || formatPathSegment(item.name);
            allMenuItems.push({
                path: linkHref,
                text: linkText,
                parent_folder: item.parent_folder,
                order: item.order,
                isStatic: false
            });
        });

        allMenuItems.sort((a, b) => {
            const pfA = a.parent_folder || '';
            const pfB = b.parent_folder || '';

            if (pfA < pfB) return -1;
            if (pfA > pfB) return 1;

            const orderA = typeof a.order === 'number' ? a.order : Infinity;
            const orderB = typeof b.order === 'number' ? b.order : Infinity;
            if (orderA !== orderB) return orderA - orderB;

            return a.text.localeCompare(b.text);
        });

        let currentParentFolder = null;

        allMenuItems.forEach(item => {
            if (!item.isStatic && item.parent_folder && item.parent_folder !== currentParentFolder) {
                const folderDisplayName = formatPathSegment(item.parent_folder.split('/').pop());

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

            if (!renderedPaths.has(item.path)) {
                const menuItem = createMenuItem(item.path, item.text);

                if (item.parent_folder) {
                    menuItem.classList.add('nav-sub-item');
                }
                ulElement.appendChild(menuItem);
                renderedPaths.add(item.path);
            }
        });

        this.dom.mainNav.appendChild(ulElement);
    }
}
