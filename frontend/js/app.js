import { renderAuth } from './auth.js';
import { renderHome, renderCollection } from './catalog.js';
import { renderStudio } from './creator.js';
import { apiFetch, clearSession, getSession, setNotice } from './api.js';

const app = document.querySelector('#app');

async function logout() {
    try {
        await apiFetch('/auth/logout', { method: 'POST', handleUnauthorized: false });
    } catch (error) {
        console.error('Endpoint logout gagal:', error);
    } finally {
        clearSession();
        setNotice('Kamu sudah keluar dari FlipPlay.');
        window.location.hash = '#/login';
    }
}

function render() {
    const route = window.location.hash.replace(/^#/, '').split('?')[0] || '/';
    const { token, role } = getSession();

    if (route === '/creator/studio' && (!token || role !== 'creator')) {
        setNotice(token
            ? 'Creator Studio hanya tersedia untuk akun creator.'
            : 'Masuk dengan akun creator untuk membuka Creator Studio.');
        window.location.hash = '#/login';
        return;
    }

    if (route === '/login' || route === '/register') renderAuth(app, route.slice(1), logout);
    else if (route === '/creator/studio') renderStudio(app, logout);
    else if (route === '/koleksi') {
        if (!token) {
            setNotice('Masuk terlebih dahulu untuk membuka koleksi favoritmu.');
            window.location.hash = '#/login';
            return;
        }
        renderCollection(app, logout);
    }
    else renderHome(app, logout);
}

window.addEventListener('hashchange', render);
render();
