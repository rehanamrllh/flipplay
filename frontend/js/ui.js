import { getSession } from './api.js';

export function el(tag, className = '', text = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

export function actionButton(label, className = 'button', type = 'button') {
    const button = el('button', className, label);
    button.type = type;
    return button;
}

export function link(label, href, className = '') {
    const anchor = el('a', className, label);
    anchor.href = href;
    return anchor;
}

export function statusMessage(message = '', kind = 'notice') {
    const status = el('p', `status-message ${kind}`, message);
    status.setAttribute('role', 'status');
    status.hidden = !message;
    return status;
}

export function setStatus(status, message, kind = 'notice') {
    status.textContent = message;
    status.className = `status-message ${kind}`;
    status.hidden = !message;
}

export function clearFieldErrors(form) {
    form.querySelectorAll('[data-error-for]').forEach((item) => {
        item.textContent = '';
    });
}

export function showFieldErrors(form, errors = {}) {
    Object.entries(errors).forEach(([name, messages]) => {
        const error = [...form.querySelectorAll('[data-error-for]')]
            .find((item) => item.dataset.errorFor === name);
        if (error) error.textContent = messages[0] || 'Nilai tidak valid.';
    });
}

export function reportRequestError(status, error) {
    const message = error.status === 403
        ? 'Akses ditolak. Akun ini tidak memiliki izin untuk tindakan tersebut.'
        : error.message || 'Terjadi kesalahan. Silakan coba lagi.';
    setStatus(status, message, 'error');
}

export function field({ name, label, type = 'text', required = true, min = null, max = null, accept = null, options = null }) {
    const wrapper = el('label', 'field');
    const caption = el('span', 'field-label', label);
    const control = options ? document.createElement('select') : document.createElement('input');
    control.id = `field-${name}`;
    control.name = name;

    if (options) {
        options.forEach(([value, title]) => {
            const option = el('option', '', title);
            option.value = value;
            control.append(option);
        });
    } else {
        control.type = type;
        if (min !== null) control.min = String(min);
        if (max !== null) control.max = String(max);
        if (accept) control.accept = accept;
    }

    control.required = required;
    const error = el('small', 'field-error');
    error.dataset.errorFor = name;
    wrapper.append(caption, control, error);
    return { wrapper, control };
}

export function safeImageUrl(value) {
    if (!value) return null;
    try {
        const image = new URL(value, window.location.href);
        return ['http:', 'https:'].includes(image.protocol) ? image.href : null;
    } catch {
        return null;
    }
}

function imageBlock(media) {
    const cover = el('div', 'cover');
    const url = safeImageUrl(media.image_url);
    if (!url) {
        const title = (media.title || 'Media')
            .split(/\s+/)
            .slice(0, 2)
            .map((word) => word[0])
            .join('')
            .toUpperCase();
        cover.append(el('span', 'cover-fallback', title));
        return cover;
    }

    const image = el('img');
    image.src = url;
    image.alt = `Cover ${media.title}`;
    image.loading = 'lazy';
    image.addEventListener('error', () => {
        const title = (media.title || 'Media')
            .split(/\s+/)
            .slice(0, 2)
            .map((word) => word[0])
            .join('')
            .toUpperCase();
        cover.replaceChildren(el('span', 'cover-fallback', title));
    }, { once: true });
    cover.append(image);
    return cover;
}

export function mediaCard(media, { showActions = false, onEdit, onDelete, onDetail } = {}) {
    const card = el('article', 'media-card');
    const info = el('div', 'media-info');
    const meta = el('div', 'card-meta');
    meta.append(
        el('span', 'type-label', media.type || 'Media'),
        el('span', 'release-year', media.release_year ? String(media.release_year) : '—'),
    );
    info.append(
        meta,
        el('h3', 'media-title', media.title || 'Tanpa judul'),
        el('p', 'media-genre', media.genre || 'Genre belum tersedia'),
        el('p', 'media-count', media.type === 'Manga'
            ? `${media.chapters || '—'} chapter`
            : `${media.episodes || '—'} episode`),
    );
    card.append(imageBlock(media), info);

    if (onDetail) {
        const detail = actionButton('Lihat detail', 'button button-outline button-small');
        detail.addEventListener('click', () => onDetail(media));
        const actions = el('div', 'card-actions');
        actions.append(detail);
        card.append(actions);
    } else if (showActions) {
        const actions = el('div', 'card-actions');
        const edit = actionButton('Ubah', 'button button-outline button-small');
        const remove = actionButton('Hapus', 'button button-text button-small');
        edit.addEventListener('click', () => onEdit(media));
        remove.addEventListener('click', () => onDelete(media.id, remove));
        actions.append(edit, remove);
        card.append(actions);
    }

    return card;
}

export function openMediaDetail(media, { isFavorite = false, onFavorite, onShare } = {}) {
    document.querySelector('.media-detail-backdrop')?.remove();

    const backdrop = el('div', 'media-detail-backdrop');
    backdrop.setAttribute('role', 'presentation');

    const dialog = el('section', 'media-detail');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', `Detail ${media.title}`);

    const close = actionButton('×', 'detail-close');
    close.setAttribute('aria-label', 'Tutup detail media');
    close.addEventListener('click', () => backdrop.remove());

    const coverArea = el('div', 'detail-cover');
    const url = safeImageUrl(media.image_url);
    if (url) {
        const image = el('img');
        image.src = url;
        image.alt = `Cover ${media.title}`;
        image.addEventListener('error', () => {
            coverArea.classList.add('detail-cover-fallback');
            coverArea.textContent = media.title || 'Media';
        }, { once: true });
        coverArea.append(image);
    } else {
        coverArea.classList.add('detail-cover-fallback');
        coverArea.textContent = media.title || 'Media';
    }

    const content = el('div', 'detail-content');
    content.append(
        el('p', 'eyebrow', `${media.type || 'Media'} · ${media.release_year || 'Tahun belum tersedia'}`),
        el('h2', '', media.title || 'Tanpa judul'),
        el('p', 'detail-genre', media.genre || 'Genre belum tersedia'),
        el('p', 'detail-count', media.type === 'Manga'
            ? `${media.chapters || '—'} chapter`
            : `${media.episodes || '—'} episode`),
    );

    if (Array.isArray(media.users)) {
        content.append(el(
            'p',
            'detail-users',
            `${media.users.length} pengguna menyimpan media ini`,
        ));
    }

    if (onFavorite) {
        const favorite = actionButton(
            isFavorite ? 'Hapus dari koleksi' : '♡ Simpan ke koleksi',
            isFavorite ? 'button button-favorite is-favorite' : 'button button-favorite',
        );
        favorite.addEventListener('click', async () => {
            favorite.disabled = true;
            const nextFavorite = await onFavorite(media, isFavorite);
            if (typeof nextFavorite === 'boolean') {
                favorite.textContent = nextFavorite ? 'Hapus dari koleksi' : '♡ Simpan ke koleksi';
                favorite.className = nextFavorite
                    ? 'button button-favorite is-favorite'
                    : 'button button-favorite';
            }
            favorite.disabled = false;
        });
        content.append(favorite);
    }

    if (onShare) {
        const shareWrap = el('div', 'detail-share-wrap');
        const shareBtn = actionButton('Buat tautan berbagi', 'button button-outline button-small');
        const shareResult = el('div', 'detail-share-result');
        shareResult.hidden = true;

        shareBtn.addEventListener('click', async () => {
            shareBtn.disabled = true;
            shareResult.hidden = true;
            try {
                const res = await onShare(media);
                const token = res?.data?.token;
                if (token) {
                    const shareUrl = `${window.location.origin}${window.location.pathname}#/share/${encodeURIComponent(token)}`;
                    const input = el('input', 'share-url-input');
                    input.type = 'text';
                    input.readOnly = true;
                    input.value = shareUrl;
                    input.setAttribute('aria-label', 'URL tautan berbagi');

                    const manageLink = link('Kelola di halaman Tautan', '#/tautan', 'inline-link');
                    manageLink.addEventListener('click', () => backdrop.remove());

                    shareResult.replaceChildren(
                        el('p', 'share-inline-note', 'Tautan berlaku 24 jam:'),
                        input,
                        manageLink,
                    );
                    shareResult.hidden = false;
                }
            } catch (error) {
                shareResult.replaceChildren(el('p', 'status-message error', error.message || 'Gagal membuat tautan berbagi.'));
                shareResult.hidden = false;
            } finally {
                shareBtn.disabled = false;
            }
        });

        shareWrap.append(shareBtn, shareResult);
        content.append(shareWrap);
    }

    dialog.append(close, coverArea, content);
    backdrop.append(dialog);
    document.body.append(backdrop);

    const closeOnEscape = (event) => {
        if (event.key === 'Escape') {
            backdrop.remove();
            document.removeEventListener('keydown', closeOnEscape);
        }
    };
    document.addEventListener('keydown', closeOnEscape);
    backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop) {
            backdrop.remove();
            document.removeEventListener('keydown', closeOnEscape);
        }
    });
    close.focus();
}

function header(onLogout) {
    const { token, role, name } = getSession();
    const bar = document.querySelector('#site-header');
    const inner = bar?.querySelector('.header-inner');
    const nav = bar?.querySelector('#primary-navigation');
    if (!bar || !inner || !nav) return el('header', 'site-header');

    nav.replaceChildren(link('Katalog', '#/', 'nav-link'));

    if (token) {
        nav.append(link('Koleksi', '#/koleksi', 'nav-link'));
        nav.append(link('Tautan', '#/tautan', 'nav-link'));
    }
    if (token && role === 'creator') {
        nav.append(link('Creator Studio', '#/creator/studio', 'nav-link'));
    }
    if (token) {
        nav.append(
            el('span', 'account-label', name ? `Hai, ${name}` : role),
            actionButton('Keluar', 'button button-small button-quiet'),
        );
        nav.lastElementChild.addEventListener('click', onLogout);
    } else {
        nav.append(link('Masuk', '#/login', 'nav-link'), link('Daftar', '#/register', 'button button-small'));
    }

    const menuToggle = bar.querySelector('#menu-toggle');
    if (menuToggle) {
        const closeMenu = () => {
            nav.classList.remove('is-open');
            menuToggle.setAttribute('aria-expanded', 'false');
        };
        menuToggle.onclick = () => {
            const open = menuToggle.getAttribute('aria-expanded') !== 'true';
            menuToggle.setAttribute('aria-expanded', String(open));
            nav.classList.toggle('is-open', open);
        };
        nav.querySelectorAll('a').forEach((item) => item.addEventListener('click', closeMenu));
    }

    return bar;
}

export function layout(app, main, onLogout) {
    header(onLogout);
    const oldMain = app.querySelector('#main-content');
    if (oldMain) oldMain.replaceWith(main);
    main.id = 'main-content';
}
