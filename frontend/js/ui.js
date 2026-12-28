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
        cover.append(el('span', 'cover-fallback', 'FP'));
        return cover;
    }

    const image = el('img');
    image.src = url;
    image.alt = `Cover ${media.title}`;
    image.loading = 'lazy';
    image.addEventListener('error', () => {
        cover.replaceChildren(el('span', 'cover-fallback', 'FP'));
    }, { once: true });
    cover.append(image);
    return cover;
}

export function mediaCard(media, { showActions = false, onEdit, onDelete } = {}) {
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

    if (showActions) {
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

function header(onLogout) {
    const { token, role, name } = getSession();
    const bar = document.querySelector('#site-header');
    const inner = bar?.querySelector('.header-inner');
    const nav = bar?.querySelector('#primary-navigation');
    if (!bar || !inner || !nav) return el('header', 'site-header');

    nav.replaceChildren(link('Katalog', '#/', 'nav-link'));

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
