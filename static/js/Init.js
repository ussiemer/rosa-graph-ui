import { App } from './App.js';

// --- 2. Entry Point ---
document.addEventListener('DOMContentLoaded', async () => {
    try {
        // Instantiate the main application class
        new App();
    } catch (error) {
        // Catch any critical errors during App initialization
        console.error('Fatal error during application startup:', error);
        // Display a user-friendly error on the page if possible
        const body = document.body;
        if (body) {
            const errorMessageDiv = document.createElement('div');
            errorMessageDiv.style.cssText = 'color: red; text-align: center; margin-top: 50px; font-size: 1.2em;';
            errorMessageDiv.textContent = 'Oops! Something went wrong loading the application. Please try again or contact support.';
            body.prepend(errorMessageDiv);
        }
    }
});
