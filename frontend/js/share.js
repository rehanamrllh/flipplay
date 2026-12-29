import { apiFetch, getSession } from './api.js';
import {
    actionButton,
    el,
    layout,
    link,
    reportRequestError,
    safeImageUrl,
    setStatus,
    statusMessage,
} from './ui.js';

export function buildShareUrl(token) {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}#/share/${encodeURIComponent(token)}`;
}

export async function createShareLink(mediaId) {
    return apiFetch('/share-links', {
        method: 'POST',
        body: { media_id: Number(mediaId) },
    });
}

function formatExpiry(isoString) {
    if (!isoString) return '—';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(date);
}

async function copyText(text, button, defaultLabel = 'Salin tautan') {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
        } else {
            const input = document.createElement('input');
            input.value = text;
            document.body.append(input);
            input.select();
            document.execCommand('copy');
            input.remove();
        }
        button.textContent = 'Disalin!';
        window.setTimeout(() => {
            button.textContent = defaultLabel;
        }, 1800);
    } catch {
        button.textContent = 'Gagal menyalin';
        window.setTimeout(() => {
            button.textContent = defaultLabel;
        }, 1800);
    }
}

export async function renderShareLinks(app, onLogout) {
    const { name } = getSession();
    const main = el('main', 'page-width share-page');

    const heading = el('section', 'studio-heading');
    heading.append(
        el('p', 'eyebrow', 'FlipPlay · Berbagi'),
        el('h1', '', name ? `Tautan ${name}.` : 'Tautan berbagi.'),
        el('p', '', 'Buat tautan publik berdurasi 24 jam untuk media di katalog FlipPlay. Tautan yang sudah kedaluwarsa tetap muncul sampai kamu mencabutnya.'),
    );

    const status = statusMessage();
    const createPanel = el('section', 'share-panel');
    const createTitle = el('h2', 'share-section-title', 'Buat tautan baru');
    const createForm = el('form', 'share-form');
    const selectWrap = el('label', 'field share-select-field');
    selectWrap.append(el('span', 'field-label', 'Pilih media dari katalog'));
    const mediaSelect = document.createElement('select');
    mediaSelect.id = 'share-media-select';
    mediaSelect.name = 'media_id';
    mediaSelect.required = true;
    const placeholderOpt = el('option', '', 'Memuat daftar media…');
    placeholderOpt.value = '';
    mediaSelect.append(placeholderOpt);
    selectWrap.append(mediaSelect);

    const createButton = actionButton('Buat tautan berbagi', 'button', 'submit');
    createButton.disabled = true;
    const createdBox = el('div', 'share-created-box');
    createdBox.hidden = true;

    createForm.append(selectWrap, createButton);
    createPanel.append(createTitle, createForm, createdBox);

    const listSection = el('section', 'share-list-section');
    const listHeading = el('h2', 'share-section-title', 'Daftar tautan saya');
    const listStatus = statusMessage('Memuat daftar tautan…');
    const listContainer = el('div', 'share-list');
    listSection.append(listHeading, listStatus, listContainer);

    main.append(heading, status, createPanel, listSection);
    layout(app, main, onLogout);

    async function loadMediaOptions() {
        try {
            const first = await apiFetch('/media?page=1');
            const items = Array.isArray(first?.data) ? [...first.data] : [];
            const lastPage = Number(first?.meta?.last_page || 1);
            for (let page = 2; page <= lastPage; page += 1) {
                const res = await apiFetch(`/media?page=${page}`);
                if (Array.isArray(res?.data)) items.push(...res.data);
            }

            mediaSelect.replaceChildren();
            if (!items.length) {
                const emptyOpt = el('option', '', 'Belum ada media di katalog');
                emptyOpt.value = '';
                mediaSelect.append(emptyOpt);
                createButton.disabled = true;
                return;
            }
            items.forEach((media) => {
                const opt = el('option', '', `${media.title} (${media.type})`);
                opt.value = String(media.id);
                mediaSelect.append(opt);
            });
            createButton.disabled = false;
        } catch (error) {
            if (error.status !== 401) reportRequestError(status, error);
        }
    }

    function renderCreatedResult(item) {
        const shareUrl = buildShareUrl(item.token);
        const urlInput = el('input', 'share-url-input');
        urlInput.type = 'text';
        urlInput.readOnly = true;
        urlInput.value = shareUrl;
        urlInput.setAttribute('aria-label', 'URL tautan berbagi');

        const copyBtn = actionButton('Salin tautan', 'button button-outline button-small');
        copyBtn.addEventListener('click', () => copyText(shareUrl, copyBtn));

        const openAnchor = link('Buka tautan', `#/share/${encodeURIComponent(item.token)}`, 'button button-small');
        const actions = el('div', 'share-item-actions');
        actions.append(copyBtn, openAnchor);

        createdBox.replaceChildren(
            el('p', 'eyebrow', 'Tautan siap dibagikan (berlaku 24 jam)'),
            urlInput,
            actions,
        );
        createdBox.hidden = false;
    }

    function renderShareItem(item) {
        const card = el('article', 'share-item');
        const isExpired = Boolean(item.is_expired) || new Date(item.expires_at).getTime() <= Date.now();
        const shareUrl = buildShareUrl(item.token);

        const info = el('div', 'share-item-info');
        const meta = el('div', 'share-item-meta');
        meta.append(
            el('span', 'type-label', item.media_type || 'Media'),
            el('span', isExpired ? 'share-badge is-expired' : 'share-badge is-active', isExpired ? 'Kedaluwarsa' : 'Aktif'),
        );

        const title = el('h3', 'share-item-title', item.media_title || `Media #${item.media_id}`);
        const expiry = el('p', 'share-item-expiry', `Kedaluwarsa: ${formatExpiry(item.expires_at)}`);

        const urlInput = el('input', 'share-url-input');
        urlInput.type = 'text';
        urlInput.readOnly = true;
        urlInput.value = shareUrl;
        urlInput.setAttribute('aria-label', `URL berbagi untuk ${item.media_title || 'media'}`);

        info.append(meta, title, expiry, urlInput);

        const actions = el('div', 'share-item-actions');
        const copyBtn = actionButton('Salin tautan', 'button button-outline button-small');
        copyBtn.addEventListener('click', () => copyText(shareUrl, copyBtn));

        const openAnchor = link('Buka', `#/share/${encodeURIComponent(item.token)}`, 'button button-outline button-small');

        const revokeBtn = actionButton('Cabut', 'button button-text button-small share-revoke-btn');
        revokeBtn.addEventListener('click', async () => {
            revokeBtn.disabled = true;
            try {
                await apiFetch(`/share-links/${item.id}`, { method: 'DELETE' });
                setStatus(status, 'Tautan berbagi berhasil dicabut.', 'success');
                await loadLinks();
            } catch (error) {
                if (error.status !== 401) reportRequestError(status, error);
                revokeBtn.disabled = false;
            }
        });

        actions.append(copyBtn, openAnchor, revokeBtn);
        card.append(info, actions);
        return card;
    }

    async function loadLinks() {
        setStatus(listStatus, 'Memuat daftar tautan…');
        try {
            const result = await apiFetch('/share-links');
            const items = Array.isArray(result?.data) ? result.data : [];
            listContainer.replaceChildren(...items.map(renderShareItem));
            setStatus(listStatus, items.length ? '' : 'Belum ada tautan berbagi. Pilih media di atas untuk membuat tautan pertamamu.');
        } catch (error) {
            if (error.status !== 401) reportRequestError(listStatus, error);
        }
    }

    createForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!mediaSelect.value) return;
        createButton.disabled = true;
        setStatus(status, '');
        try {
            const result = await createShareLink(mediaSelect.value);
            if (result?.data) renderCreatedResult(result.data);
            setStatus(status, result?.message || 'Tautan berbagi berhasil dibuat.', 'success');
            await loadLinks();
        } catch (error) {
            if (error.status !== 401) reportRequestError(status, error);
        } finally {
            createButton.disabled = false;
        }
    });

    await Promise.all([loadMediaOptions(), loadLinks()]);
}

export async function renderPublicShare(app, token, onLogout) {
    const main = el('main', 'page-width share-public-page');
    const status = statusMessage('Memuat informasi media…');
    const content = el('div', 'share-public-container');

    main.append(status, content);
    layout(app, main, onLogout);

    try {
        const result = await apiFetch(`/share-links/${encodeURIComponent(token)}`, {
            auth: false,
            handleUnauthorized: false,
        });
        const media = result?.data;
        if (!media) {
            throw new Error('Tautan berbagi tidak ditemukan.');
        }

        setStatus(status, '');

        const card = el('article', 'share-public-card');
        const coverArea = el('div', 'share-public-cover');
        const imageUrl = safeImageUrl(media.image_url);
        if (imageUrl) {
            const img = el('img');
            img.src = imageUrl;
            img.alt = `Cover ${media.title}`;
            img.addEventListener('error', () => {
                coverArea.classList.add('detail-cover-fallback');
                coverArea.textContent = media.title || 'Media';
            }, { once: true });
            coverArea.append(img);
        } else {
            coverArea.classList.add('detail-cover-fallback');
            coverArea.textContent = media.title || 'Media';
        }

        const info = el('div', 'share-public-info');
        info.append(
            el('p', 'eyebrow', 'Tautan berbagi FlipPlay'),
            el('span', 'type-label', media.type || 'Media'),
            el('h1', 'share-public-title', media.title || 'Tanpa judul'),
        );

        const metaLines = [];
        if (media.genre) metaLines.push(`Genre: ${media.genre}`);
        if (media.release_year) metaLines.push(`Tahun rilis: ${media.release_year}`);
        if (media.type === 'Manga' && media.chapters) metaLines.push(`${media.chapters} chapter`);
        else if (media.episodes) metaLines.push(`${media.episodes} episode`);

        if (metaLines.length) {
            info.append(el('p', 'share-public-meta', metaLines.join(' · ')));
        }

        info.append(link('Jelajahi katalog FlipPlay', '#/', 'button button-outline'));
        card.append(coverArea, info);
        content.replaceChildren(card);
    } catch (error) {
        const errorBox = el('section', 'share-public-error');
        errorBox.append(
            el('p', 'eyebrow', 'Tautan tidak tersedia'),
            el('h1', '', error.message || 'Tautan berbagi tidak dapat dibuka.'),
            el('p', '', 'Tautan ini mungkin sudah kedaluwarsa, sudah dicabut oleh pemiliknya, atau tidak ditemukan.'),
            link('Kembali ke katalog', '#/', 'button'),
        );
        setStatus(status, '');
        content.replaceChildren(errorBox);
    }
}
