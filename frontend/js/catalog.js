import { apiFetch, takeNotice } from './api.js';
import {
    actionButton,
    el,
    layout,
    mediaCard,
    reportRequestError,
    setStatus,
    statusMessage,
} from './ui.js';

async function loadCatalog({ page = 1, grid, status, pagination }) {
    setStatus(status, 'Memuat katalog…');
    grid.replaceChildren();
    pagination.replaceChildren();

    try {
        const result = await apiFetch(`/media?page=${page}`);
        const items = Array.isArray(result?.data) ? result.data : [];
        grid.replaceChildren(...items.map((media) => mediaCard(media)));
        setStatus(status, items.length ? '' : 'Belum ada media untuk ditampilkan.');

        const current = Number(result?.meta?.current_page || page);
        const last = Number(result?.meta?.last_page || current);
        if (current > 1) {
            const previous = actionButton('← Sebelumnya', 'page-button');
            previous.addEventListener('click', () => loadCatalog({ page: current - 1, grid, status, pagination }));
            pagination.append(previous);
        }
        if (last > 1) pagination.append(el('span', 'page-number', `${current} / ${last}`));
        if (current < last) {
            const next = actionButton('Berikutnya →', 'page-button');
            next.addEventListener('click', () => loadCatalog({ page: current + 1, grid, status, pagination }));
            pagination.append(next);
        }
    } catch (error) {
        if (error.status !== 401) reportRequestError(status, error);
    }
}

export function renderHome(app, onLogout) {
    const main = el('main', 'page-width');
    const hero = el('section', 'hero');
    const copy = el('div', 'hero-copy');
    copy.append(
        el('p', 'eyebrow', 'FlipPlay · Katalog cerita'),
        el('h1', 'hero-title', 'Temukan cerita yang ingin kamu ikuti.'),
        el('p', 'hero-description', 'Pilihan Anime dan Manga dari katalog FlipPlay, dikurasi untuk sesi jelajah berikutnya.'),
    );

    const note = el('aside', 'hero-note');
    note.append(
        el('span', 'note-index', '01 / JELAJAHI'),
        el('p', '', 'Mulai dari judul yang kamu kenal. Lanjutkan dengan cerita yang belum pernah kamu temukan.'),
        el('span', 'note-rule'),
    );
    hero.append(copy, note);

    const section = el('section', 'catalog-section');
    const heading = el('div', 'section-heading');
    const title = el('div');
    title.append(el('p', 'eyebrow', 'Dari katalog FlipPlay'), el('h2', '', 'Sedang tersedia'));
    heading.append(title);

    const flash = statusMessage();
    const status = statusMessage();
    const grid = el('div', 'media-grid');
    const pagination = el('div', 'pagination');
    section.append(heading, flash, status, grid, pagination);
    main.append(hero, section);
    layout(app, main, onLogout);

    const notice = takeNotice();
    if (notice) setStatus(flash, notice, 'success');
    loadCatalog({ grid, status, pagination });
}
