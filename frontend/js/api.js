import { API_BASE_URL } from './config.js';

const TOKEN_KEY = 'token';
const ROLE_KEY = 'userRole';
const NAME_KEY = 'userName';
const USER_ID_KEY = 'userId';
const NOTICE_KEY = 'flipplay.notice';

export class ApiError extends Error {
    constructor(message, status, body) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.body = body;
    }
}

export function getSession() {
    return {
        token: localStorage.getItem(TOKEN_KEY),
        role: localStorage.getItem(ROLE_KEY),
        name: localStorage.getItem(NAME_KEY),
        id: localStorage.getItem(USER_ID_KEY),
    };
}

export function storeSession(result) {
    if (!result?.token || !result?.user?.role) {
        throw new Error('Respons autentikasi tidak berisi token atau role pengguna.');
    }

    localStorage.setItem(TOKEN_KEY, result.token);
    localStorage.setItem(ROLE_KEY, result.user.role);
    localStorage.setItem(NAME_KEY, result.user.name || '');
    localStorage.setItem(USER_ID_KEY, String(result.user.id || ''));
}

export function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(NAME_KEY);
    localStorage.removeItem(USER_ID_KEY);
}

export function setNotice(message) {
    sessionStorage.setItem(NOTICE_KEY, message);
}

export function takeNotice() {
    const message = sessionStorage.getItem(NOTICE_KEY);
    sessionStorage.removeItem(NOTICE_KEY);
    return message;
}

function expireSession() {
    clearSession();
    setNotice('Sesi berakhir atau token tidak valid. Silakan masuk kembali.');
    window.location.hash = '#/login';
}

export async function apiFetch(endpoint, options = {}) {
    const { handleUnauthorized = true, auth = true, ...requestOptions } = options;
    const headers = new Headers(requestOptions.headers || {});
    headers.set('Accept', 'application/json');

    if (requestOptions.body instanceof FormData) {
        headers.delete('Content-Type');
    } else if (requestOptions.body && typeof requestOptions.body !== 'string') {
        headers.set('Content-Type', 'application/json');
        requestOptions.body = JSON.stringify(requestOptions.body);
    }

    if (auth) {
        const { token } = getSession();
        if (token) headers.set('Authorization', `Bearer ${token}`);
    }

    let response;
    try {
        response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...requestOptions,
            headers,
        });
    } catch (error) {
        throw new Error(`API tidak dapat dihubungi. Pastikan backend berjalan di ${API_BASE_URL}.`);
    }

    const body = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
        if (response.status === 401 && handleUnauthorized) expireSession();
        throw new ApiError(
            body?.message || `Permintaan gagal (HTTP ${response.status}).`,
            response.status,
            body,
        );
    }

    return body;
}