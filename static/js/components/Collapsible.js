// js/components/Collapsible.js
export class Collapsible {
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
        // Use 'change' for checkboxes, 'click' for buttons
        this.toggleElement.addEventListener('change', this.saveState.bind(this));
    }

    saveState() {
        const state = this.toggleElement.checked ? 'expanded' : 'collapsed';
        localStorage.setItem(this.storageKey, state);
        console.log(`Collapsible state for '${this.storageKey}' saved:`, state);
        this.updateContentVisibility(); // Ensure visual update after state change
    }

    loadState() {
        const savedState = localStorage.getItem(this.storageKey);
        if (savedState) {
            this.toggleElement.checked = (savedState === 'expanded');
            console.log(`Collapsible state for '${this.storageKey}' loaded:`, savedState);
        } else {
            this.toggleElement.checked = this.initialStateExpanded;
            console.log(`Collapsible state for '${this.storageKey}' default to:`, this.initialStateExpanded ? 'expanded' : 'collapsed');
        }
        this.updateContentVisibility();
    }

    toggle() {
        this.toggleElement.checked = !this.toggleElement.checked;
        this.saveState();
    }

    updateContentVisibility() {
        if (this.toggleElement.checked) {
            this.contentElement.style.display = 'block';
        } else {
            this.contentElement.style.display = 'none';
        }
    }
}
