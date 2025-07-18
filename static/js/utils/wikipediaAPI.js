// static/js/utils/wikipediaAPI.js

/**
 * Fetches the plain text extract of a Wikipedia article by its title,
 * trying English first, then German, and falling back to a "not found" message.
 * It also includes attribution information for the found content.
 *
 * @param {string} articleTitle - The title of the Wikipedia article to fetch.
 * @returns {Promise<object>} A promise that resolves to an object containing:
 * - {string} title: The title of the article.
 * - {string} extract: The plain text extract of the article.
 * - {string} [language]: The language code (e.g., 'en', 'de') if found.
 * - {string} [attribution]: The attribution string for the content, if found.
 * - {string} [error]: An error message if content couldn't be fetched.
 *
 * Returns { title: string, extract: string, language: string, attribution: string }
 * or { title: 'Not Found/Error', extract: string }.
 */
export async function fetchWikipediaNodeContent(articleTitle) {
    if (!articleTitle) {
        console.warn("No article title provided to fetchWikipediaNodeContent.");
        return {
            title: "Error",
            extract: "No article title provided.",
            error: "No article title provided."
        };
    }

    const preferredLanguages = ['en', 'de', 'ru', 'pl', 'uk'];

    for (const languageCode of preferredLanguages) {
        const wikipediaArticleUrl = `https://${languageCode}.wikipedia.org/wiki/${encodeURIComponent(articleTitle.replace(/ /g, '_'))}`;
        const apiUrl = `https://${languageCode}.wikipedia.org/w/api.php?action=query&format=json&origin=*&titles=${encodeURIComponent(articleTitle)}&prop=extracts&explaintext&exintro&redirects=1`;

        try {
            const response = await fetch(apiUrl);

            if (!response.ok) {
                const errorData = await response.json().catch(() => null);
                let errorMessage = `HTTP error! status: ${response.status}`;
                if (errorData && errorData.error && errorData.error.info) {
                    errorMessage = `Wikipedia API Error (${languageCode.toUpperCase()}): ${errorData.error.info}`;
                }
                console.warn(`Attempt failed for "${articleTitle}" in ${languageCode.toUpperCase()}: ${errorMessage}`);
                continue; // Try the next language
            }

            const data = await response.json();
            const pages = data.query.pages;
            const pageId = Object.keys(pages)[0];

            if (pageId !== '-1') {
                const articleData = pages[pageId];
                const title = articleData.title;
                const extract = articleData.extract || `No extract available for "${title}" in ${languageCode.toUpperCase()}.`;

                const attribution = `Content from "<a href="${wikipediaArticleUrl}" target="_blank" rel="noopener noreferrer">${title}</a>" on Wikipedia, licensed under <a href="http://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>.`;

                return {
                    title: title,
                    extract: extract,
                    language: languageCode,
                    attribution: attribution
                };
            }

            console.log(`Article "${articleTitle}" not found in ${languageCode.toUpperCase()}, trying next language...`);

        } catch (error) {
            console.error(`Network or unexpected error for "${articleTitle}" in ${languageCode.toUpperCase()}:`, error);
            continue;
        }
    }

    return {
        title: 'Not Found',
        extract: `Article "${articleTitle}" could not be found on Wikipedia in English, German, Russian, Polish, or Ukrainian.`,
        error: "Article not found"
    };
}
