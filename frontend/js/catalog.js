import { apiFetch, getSession, takeNotice } from './api.js';
import { createShareLink } from './share.js';
import {
    actionButton,
    el,
    layout,
    mediaCard,
    openMediaDetail,
    reportRequestError,
    setStatus,
    statusMessage,
} from './ui.js';

async function loadCatalog({ page = 1, search = '', grid, status, pagination, onItems }) {
    setStatus(status, 'Memuat katalog…');
    grid.replaceChildren();
    pagination.replaceChildren();

    try {
        const result = await apiFetch(`/media?page=${page}&search=${encodeURIComponent(search)}`);
        const items = Array.isArray(result?.data) ? result.data : [];
        grid.replaceChildren(...items.map((media) => mediaCard(media)));
        if (onItems) onItems(items);
        setStatus(status, items.length ? '' : 'Belum ada media untuk ditampilkan.');

        const current = Number(result?.meta?.current_page || page);
        const last = Number(result?.meta?.last_page || current);
        if (current > 1) {
            const previous = actionButton('← Sebelumnya', 'page-button');
            previous.addEventListener('click', () => loadCatalog({ page: current - 1, search, grid, status, pagination, onItems }));
            pagination.append(previous);
        }
        if (last > 1) pagination.append(el('span', 'page-number', `${current} / ${last}`));
        if (current < last) {
            const next = actionButton('Berikutnya →', 'page-button');
            next.addEventListener('click', () => loadCatalog({ page: current + 1, search, grid, status, pagination, onItems }));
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

    const searchWrap = el('div', 'catalog-search');
    const searchLabel = el('label', 'search-field');
    searchLabel.append(el('span', 'sr-only', 'Cari judul media'));
    const searchInput = el('input', 'search-input');
    searchInput.type = 'search';
    searchInput.placeholder = 'Cari judul…';
    searchInput.autocomplete = 'off';
    searchLabel.append(searchInput);
    searchWrap.append(searchLabel);
    heading.append(title, searchWrap);

    const filters = el('div', 'catalog-filters');
    const filterTypes = [
        ['Semua', 'Semua'],
        ['Anime', 'Anime'],
        ['Manga', 'Manga'],
    ];
    let activeType = 'Semua';
    filterTypes.forEach(([value, label]) => {
        const filter = actionButton(label, value === 'Semua'
            ? 'filter-button is-active'
            : 'filter-button');
        filter.dataset.type = value;
        filter.addEventListener('click', () => {
            activeType = value;
            filters.querySelectorAll('.filter-button').forEach((item) => item.classList.remove('is-active'));
            filter.classList.add('is-active');
            applyCatalogFilters();
        });
        filters.append(filter);
    });

    const flash = statusMessage();
    const status = statusMessage();
    const grid = el('div', 'media-grid');
    const pagination = el('div', 'pagination');
    let visibleItems = [];
    const { id: userId } = getSession();
    let favoriteIds = new Set();

    async function loadFavorites() {
        if (!userId) return;
        try {
            const result = await apiFetch(`/users/${userId}/collection`);
            const media = Array.isArray(result?.data?.media?.data)
                ? result.data.media.data
                : Array.isArray(result?.data?.media)
                    ? result.data.media
                    : [];
            favoriteIds = new Set(media.map((item) => item.id));
            applyCatalogFilters();
        } catch (error) {
            if (error.status !== 401) console.warn(error.message);
        }
    }

    async function toggleFavorite(media, savedOverride) {
        if (!userId) {
            window.location.hash = '#/login';
            return false;
        }
        const saved = typeof savedOverride === 'boolean'
            ? savedOverride
            : favoriteIds.has(media.id);
        try {
            await apiFetch(`/users/${userId}/collection/${media.id}`, {
                method: saved ? 'DELETE' : 'POST',
            });
            if (saved) favoriteIds.delete(media.id);
            else favoriteIds.add(media.id);
            applyCatalogFilters();
            return !saved;
        } catch (error) {
            setStatus(status, error.status === 409
                ? 'Media sudah tersimpan di koleksi.'
                : error.message || 'Gagal memperbarui koleksi.', 'error');
            return saved;
        }
    }

    function applyCatalogFilters() {
        const keyword = searchInput.value.trim().toLowerCase();
        const filtered = visibleItems.filter((media) => {
            const matchesType = activeType === 'Semua' || media.type === activeType;
            const matchesText = !keyword
                || media.title?.toLowerCase().includes(keyword)
                || media.genre?.toLowerCase().includes(keyword);
            return matchesType && matchesText;
        });
        grid.replaceChildren(...filtered.map((media) => mediaCard(media, {
            onDetail: (item) => openMediaDetail(item, {
                isFavorite: favoriteIds.has(item.id),
                onFavorite: userId ? toggleFavorite : undefined,
                onShare: userId ? (detailItem) => createShareLink(detailItem.id) : undefined,
            }),
        })));
        setStatus(status, filtered.length
            ? ''
            : 'Tidak ada media yang cocok dengan pencarian atau filter.');
    }

    let searchTimer;
    searchInput.addEventListener('input', () => {
        applyCatalogFilters();
        window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(() => {
            loadCatalog({
                page: 1,
                search: searchInput.value.trim(),
                grid,
                status,
                pagination,
                onItems: (items) => {
                    visibleItems = items;
                    applyCatalogFilters();
                },
            });
        }, 350);
    });
    section.append(heading, filters, flash, status, grid, pagination);

    const contact = el('section', 'contact-section');
    contact.id = 'kontak';
    const contactCopy = el('div', 'contact-copy');
    contactCopy.append(
        el('p', 'eyebrow', 'Hubungi FlipPlay'),
        el('h2', '', 'Punya cerita atau saran untuk katalog?'),
        el('p', '', 'Kirim pesan singkat, ide, atau masukan tentang pengalamanmu menggunakan FlipPlay.'),
    );
    const contactForm = el('form', 'contact-form');
    contactForm.noValidate = true;
    const contactStatus = statusMessage();
    const contactName = el('input', 'contact-control');
    contactName.name = 'name';
    contactName.placeholder = 'Nama';
    contactName.required = true;
    const contactEmail = el('input', 'contact-control');
    contactEmail.type = 'email';
    contactEmail.name = 'email';
    contactEmail.placeholder = 'Email';
    contactEmail.required = true;
    const contactMessage = el('textarea', 'contact-control');
    contactMessage.name = 'message';
    contactMessage.placeholder = 'Pesan';
    contactMessage.rows = 4;
    contactMessage.required = true;
    const contactSubmit = actionButton('Kirim pesan', 'button', 'submit');
    contactForm.append(contactName, contactEmail, contactMessage, contactSubmit, contactStatus);
    contactForm.addEventListener('submit', (event) => {
        event.preventDefault();
        if (!contactForm.checkValidity()) {
            setStatus(contactStatus, 'Lengkapi nama, email, dan pesan sebelum dikirim.', 'error');
            contactForm.reportValidity();
            return;
        }
        contactSubmit.disabled = true;
        setStatus(contactStatus, 'Pesan sedang diproses…');
        window.setTimeout(() => {
            contactForm.reset();
            contactSubmit.disabled = false;
            setStatus(contactStatus, 'Pesan berhasil dicatat. Terima kasih telah menghubungi FlipPlay.', 'success');
        }, 500);
    });
    contact.append(contactCopy, contactForm);

    main.append(hero, section);
    main.append(contact);
    layout(app, main, onLogout);

    const notice = takeNotice();
    if (notice) setStatus(flash, notice, 'success');
    loadCatalog({
        grid,
        status,
        pagination,
        onItems: (items) => {
            visibleItems = items;
            applyCatalogFilters();
        },
    });
    loadFavorites();
}

export async function renderCollection(app, onLogout) {
    const { id: userId, name } = getSession();
    const main = el('main', 'page-width collection-page');
    const heading = el('section', 'studio-heading');
    heading.append(
        el('p', 'eyebrow', 'FlipPlay · Koleksi pribadi'),
        el('h1', '', name ? `Koleksi ${name}.` : 'Koleksi favoritmu.'),
        el('p', '', 'Media yang sudah kamu simpan dari katalog FlipPlay.'),
    );

    const status = statusMessage('Memuat koleksi…');
    const grid = el('div', 'media-grid collection-grid');
    main.append(heading, status, grid);
    layout(app, main, onLogout);

    try {
        const result = await apiFetch(`/users/${userId}/collection`);
        const items = Array.isArray(result?.data?.media?.data)
            ? result.data.media.data
            : Array.isArray(result?.data?.media)
                ? result.data.media
                : [];
        grid.replaceChildren(...items.map((media) => mediaCard(media, {
            onDetail: (item) => openMediaDetail(item, {
                isFavorite: true,
                onFavorite: async (detailItem) => {
                try {
                    await apiFetch(`/users/${userId}/collection/${detailItem.id}`, { method: 'DELETE' });
                    await renderCollection(app, onLogout);
                    document.querySelector('.media-detail-backdrop')?.remove();
                    return false;
                } catch (error) {
                    setStatus(status, error.message || 'Gagal menghapus media dari koleksi.', 'error');
                    return true;
                }
                },
            }),
        })));
        setStatus(status, items.length ? '' : 'Belum ada media favorit. Tambahkan media dari katalog.');
    } catch (error) {
        reportRequestError(status, error);
    }
}
