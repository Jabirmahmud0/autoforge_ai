import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000';
export const API = `${BACKEND_URL}/api`;

const client = axios.create({
    baseURL: API,
    headers: { 'Content-Type': 'application/json' },
});

export const api = {
    health: () => client.get('/health').then((r) => r.data),

    // generate
    generate: (query, prompt_version_id = null) =>
        client.post('/generate', { query, prompt_version_id }).then((r) => r.data),
    regenerate: (interaction_id) =>
        client.post(`/regenerate/${interaction_id}`).then((r) => r.data),
    feedback: (interaction_id, rating) =>
        client.post('/feedback', { interaction_id, rating }).then((r) => r.data),

    // interactions
    interactions: (params = {}) => client.get('/interactions', { params }).then((r) => r.data),
    interaction: (id) => client.get(`/interactions/${id}`).then((r) => r.data),

    // prompts
    prompts: () => client.get('/prompts').then((r) => r.data),
    createPrompt: (payload) => client.post('/prompts', payload).then((r) => r.data),
    activatePrompt: (id) => client.put(`/prompts/${id}/activate`).then((r) => r.data),
    deletePrompt: (id) => client.delete(`/prompts/${id}`).then((r) => r.data),

    // ab tests
    runAbTest: (prompt_a_id, prompt_b_id, queries) =>
        client.post('/ab-test/run', { prompt_a_id, prompt_b_id, queries }).then((r) => r.data),
    abHistory: () => client.get('/ab-test/history').then((r) => r.data),

    // datasets
    datasetPreview: (min_score = 0.75, limit = 50) =>
        client.get('/datasets/preview', { params: { min_score, limit } }).then((r) => r.data),
    datasetExportUrl: (min_score = 0.75) =>
        `${API}/datasets/export?min_score=${min_score}`,

    // metrics
    metrics: () => client.get('/metrics').then((r) => r.data),
    trends: (limit = 50) => client.get('/metrics/trends', { params: { limit } }).then((r) => r.data),
    promptComparison: () => client.get('/metrics/prompt-comparison').then((r) => r.data),
};

export default api;
