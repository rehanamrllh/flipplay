const configuredBaseUrl = document
    .querySelector('meta[name="flipplay-api-base-url"]')
    ?.content
    ?.trim();

export const API_BASE_URL = configuredBaseUrl || 'http://127.0.0.1:8000/api';