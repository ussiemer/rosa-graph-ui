export class DataService {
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

    async getAllText() {
        return this.fetchData('/api/text', 'text data');
    }
}
