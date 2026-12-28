import './bootstrap';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || `${window.location.origin}/api`).replace(/\/+$/, '');
const TOKEN_KEY = 'token';
const ROLE_KEY = 'userRole';
const NOTICE_KEY = 'flipplay.notice';
const app = document.querySelector('#app');

function element(tag, attributes = {}, ...children) {
    const node = document.createElement(tag);

    Object.entries(attributes).forEach(([name, value]) => {
        if (value !== null && value !== undefined) {
            if (name === 'className') {
                node.className = value;
            } else {
                node.setAttribute(name, String(value));
            }
        }
    });

    children.flat().forEach((child) => {
        if (child !== null && child !== undefined) {
            node.append(child instanceof Node ? child : document.createTextNode(String(child)));
        }
    });

    return node;
}

function setNotice(message) {
    sessionStorage.setItem(NOTICE_KEY, message);
}

function takeNotice() {
    const message = sessionStorage.getItem(NOTICE_KEY);
    sessionStorage.removeItem(NOTICE_KEY);
    return message;
}

function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
}

function handleExpiredSession() {
    clearSession();
    setNotice('Sesi berakhir atau token tidak valid. Silakan login kembali.');
    window.location.assign('/login');
}

async function apiFetch(endpoint, options = {}) {
    const { handleUnauthorized = true, ...requestOptions } = options;
    const headers = new Headers(requestOptions.headers || {});
    headers.set('Accept', 'application/json');

    if (requestOptions.body instanceof FormData) {
        headers.delete('Content-Type');
    } else if (requestOptions.body && typeof requestOptions.body !== 'string') {
        headers.set('Content-Type', 'application/json');
        requestOptions.body = JSON.stringify(requestOptions.body);
    }

    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...requestOptions,
        headers,
    });
    const body = response.status === 204 ? null : await response.json().catch(() => null);

    if (!response.ok) {
        if (response.status === 401 && handleUnauthorized) {
            handleExpiredSession();
        }

        const error = new Error(body?.message || `Permintaan gagal (HTTP ${response.status}).`);
        error.status = response.status;
        error.body = body;
        throw error;
    }

    return body;
}

function storeSession(result) {
    if (!result?.token || !result?.user?.role) {
        throw new Error('Respons autentikasi tidak berisi token atau role pengguna.');
    }

    localStorage.setItem(TOKEN_KEY, result.token);
    localStorage.setItem(ROLE_KEY, result.user.role);
}

function setStatus(status, message, type = 'info') {
    status.textContent = message;
    status.className = `status-message ${type}`;
    status.hidden = !message;
}

function clearFieldErrors(form) {
    form.querySelectorAll('[data-error-for]').forEach((fieldError) => {
        fieldError.textContent = '';
    });
}

function showFieldErrors(form, errors = {}) {
    Object.entries(errors).forEach(([name, messages]) => {
        const fieldError = [...form.querySelectorAll('[data-error-for]')]
            .find((item) => item.dataset.errorFor === name);
        if (fieldError) {
            fieldError.textContent = messages[0] || 'Nilai tidak valid.';
        }
    });
}

function showRequestError(status, error) {
    if (error.status === 403) {
        setStatus(status, 'Akses ditolak. Akun Anda tidak memiliki izin untuk tindakan ini.', 'error');
    } else {
        setStatus(status, error.message || 'Terjadi kesalahan. Silakan coba lagi.', 'error');
    }
}

function safeImageUrl(value) {
    if (!value) return null;

    try {
        const url = new URL(value, window.location.origin);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
    } catch {
        return null;
    }
}

function createHeader() {
    const header = element('header', { className: 'site-header' });
    const brand = element('a', { className: 'brand', href: '/' }, 'FlipPlay');
    const nav = element('nav', { className: 'main-nav', 'aria-label': 'Navigasi utama' });
    const role = localStorage.getItem(ROLE_KEY);
    const token = localStorage.getItem(TOKEN_KEY);

    nav.append(element('a', { href: '/' }, 'Jelajahi'));

    if (role === 'creator') {
        nav.append(element('a', { href: '/creator/studio', id: 'creator-studio-menu' }, 'Creator Studio'));
    }

    if (token) {
        const logoutButton = element('button', { className: 'button button-quiet', type: 'button' }, 'Keluar');
        logoutButton.addEventListener('click', logout);
        nav.append(logoutButton);
    } else {
        nav.append(
            element('a', { href: '/login' }, 'Masuk'),
            element('a', { className: 'button button-small', href: '/register' }, 'Daftar'),
        );
    }

    header.append(brand, nav);
    return header;
}

function renderLayout(main) {
    app.replaceChildren(createHeader(), main);
}

function renderMediaCard(media, { deletable = false, onDelete = null } = {}) {
    const card = element('article', { className: 'media-card' });
    const cover = element('div', { className: 'media-cover' });
    const imageUrl = safeImageUrl(media.image_url);

    if (imageUrl) {
        const image = element('img', {
            src: imageUrl,
            alt: `Cover ${media.title}`,
            loading: 'lazy',
        });
        image.addEventListener('error', () => {
            cover.replaceChildren(element('span', { className: 'cover-placeholder' }, 'FlipPlay'));
        }, { once: true });
        cover.append(image);
    } else {
        cover.append(element('span', { className: 'cover-placeholder' }, 'FlipPlay'));
    }

    const details = element('div', { className: 'media-details' },
        element('span', { className: 'eyebrow' }, media.type || 'Media'),
        element('h3', {}, media.title || 'Tanpa judul'),
        element('p', { className: 'media-meta' }, `${media.genre || 'Genre belum diisi'} · ${media.release_year || '-'}`),
        element('p', { className: 'media-meta' }, media.type === 'Manga'
            ? `${media.chapters || '-'} chapter`
            : `${media.episodes || '-'} episode`),
    );

    card.append(cover, details);

    if (deletable && onDelete) {
        const actions = element('div', { className: 'media-actions' });
        const deleteButton = element('button', {
            className: 'button button-danger button-small',
            type: 'button',
        }, 'Hapus');
        deleteButton.addEventListener('click', () => onDelete(media.id, deleteButton));
        actions.append(deleteButton);
        card.append(actions);
    }

    return card;
}

async function loadMedia(page, grid, status, pagination) {
    setStatus(status, 'Memuat katalog FlipPlay...');
    grid.replaceChildren();

    try {
        const result = await apiFetch(`/media?page=${page}`);
        const items = Array.isArray(result?.data) ? result.data : [];
        grid.replaceChildren(...items.map((media) => renderMediaCard(media)));
        setStatus(status, items.length ? '' : 'Belum ada konten FlipPlay.', 'info');

        const currentPage = Number(result?.meta?.current_page || page);
        const lastPage = Number(result?.meta?.last_page || currentPage);
        pagination.replaceChildren();

        if (currentPage > 1) {
            const previous = element('button', { className: 'button button-quiet', type: 'button' }, 'Sebelumnya');
            previous.addEventListener('click', () => loadMedia(currentPage - 1, grid, status, pagination));
            pagination.append(previous);
        }

        if (lastPage > 1) {
            pagination.append(element('span', { className: 'page-indicator' }, `Halaman ${currentPage} dari ${lastPage}`));
        }

        if (currentPage < lastPage) {
            const next = element('button', { className: 'button button-quiet', type: 'button' }, 'Berikutnya');
            next.addEventListener('click', () => loadMedia(currentPage + 1, grid, status, pagination));
            pagination.append(next);
        }
    } catch (error) {
        if (error.status !== 401) {
            showRequestError(status, error);
        }
    }
}

function renderHome() {
    const main = element('main', { className: 'page-content' });
    const intro = element('section', { className: 'hero' },
        element('p', { className: 'eyebrow' }, 'Temukan cerita favoritmu'),
        element('h1', {}, 'Satu tempat untuk dunia Anime & Manga.'),
        element('p', { className: 'hero-copy' }, 'Jelajahi pilihan komunitas dan temukan tontonan atau bacaan berikutnya.'),
    );
    const section = element('section', { className: 'catalog-section' });
    const heading = element('div', { className: 'section-heading' },
        element('div', {},
            element('p', { className: 'eyebrow' }, 'Katalog'),
            element('h2', {}, 'Konten FlipPlay'),
        ),
    );
    const status = element('p', { className: 'status-message', role: 'status', hidden: true });
    const grid = element('div', { className: 'media-grid' });
    const pagination = element('div', { className: 'pagination' });

    section.append(heading, status, grid, pagination);
    main.append(intro, section);
    renderLayout(main);
    loadMedia(1, grid, status, pagination);
}

function authField({ label, name, type = 'text', autocomplete, required = true }) {
    const field = element('label', { className: 'form-field', for: `field-${name}` },
        element('span', {}, label),
        element('input', {
            id: `field-${name}`,
            name,
            type,
            autocomplete,
            required: required ? '' : null,
        }),
        element('small', { className: 'field-error', 'data-error-for': name, 'aria-live': 'polite' }),
    );
    return field;
}

function renderAuth(mode) {
    const registering = mode === 'register';
    const main = element('main', { className: 'auth-layout' });
    const panel = element('section', { className: 'auth-panel' });
    const status = element('p', { className: 'status-message', role: 'status', hidden: true });
    const form = element('form', { className: 'auth-form' });
    const submit = element('button', { className: 'button', type: 'submit' }, registering ? 'Buat akun' : 'Masuk');

    panel.append(
        element('p', { className: 'eyebrow' }, registering ? 'Gabung dengan FlipPlay' : 'Selamat datang kembali'),
        element('h1', {}, registering ? 'Buat akun baru' : 'Masuk ke akun Anda'),
        element('p', { className: 'form-intro' }, registering
            ? 'Akun baru didaftarkan sebagai pengguna. Setelah masuk, Anda bisa menjelajahi katalog.'
            : 'Masuk untuk menyimpan sesi dan mengakses fitur sesuai role akun.'),
        status,
    );

    if (registering) {
        form.append(authField({ label: 'Nama', name: 'name', autocomplete: 'name' }));
    }
    form.append(
        authField({ label: 'Email', name: 'email', type: 'email', autocomplete: 'email' }),
        authField({ label: 'Password', name: 'password', type: 'password', autocomplete: registering ? 'new-password' : 'current-password' }),
    );
    if (registering) {
        form.append(authField({ label: 'Konfirmasi password', name: 'password_confirmation', type: 'password', autocomplete: 'new-password' }));
    }
    form.append(submit);
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        submit.disabled = true;
        submit.textContent = registering ? 'Membuat akun...' : 'Memeriksa...';
        clearFieldErrors(form);
        setStatus(status, registering ? 'Mendaftarkan akun...' : 'Sedang login...');

        const values = Object.fromEntries(new FormData(form).entries());

        try {
            const result = await apiFetch(`/auth/${mode}`, {
                method: 'POST',
                body: values,
                handleUnauthorized: false,
            });
            storeSession(result);
            setNotice(registering ? 'Akun berhasil dibuat. Anda sudah masuk.' : `Berhasil masuk sebagai ${result.user.name}.`);
            window.location.assign('/');
        } catch (error) {
            if (error.status === 422) {
                showFieldErrors(form, error.body?.errors);
            }
            showRequestError(status, error);
        } finally {
            submit.disabled = false;
            submit.textContent = registering ? 'Buat akun' : 'Masuk';
        }
    });

    panel.append(form);
    const alternate = element('p', { className: 'auth-alternate' },
        registering ? 'Sudah punya akun? ' : 'Belum punya akun? ',
        element('a', { href: registering ? '/login' : '/register' }, registering ? 'Masuk' : 'Daftar'),
    );
    panel.append(alternate);
    main.append(panel);
    renderLayout(main);

    const notice = takeNotice();
    if (notice) setStatus(status, notice, 'info');
}

function mediaField({ label, name, type = 'text', required = true, min = null, max = null, accept = null }) {
    const input = element('input', {
        id: `media-${name}`,
        name,
        type,
        required: required ? '' : null,
        min,
        max,
        accept,
    });
    const field = element('label', { className: 'form-field', for: `media-${name}` },
        element('span', {}, label),
        input,
        element('small', { className: 'field-error', 'data-error-for': name, 'aria-live': 'polite' }),
    );
    return { field, input };
}

async function loadStudioMedia(grid, status) {
    setStatus(status, 'Memuat konten Creator Studio...');
    grid.replaceChildren();

    try {
        const result = await apiFetch('/creator/studio/media');
        const items = Array.isArray(result?.data) ? result.data : [];
        grid.replaceChildren(...items.map((media) => renderMediaCard(media, {
            deletable: true,
            onDelete: deleteStudioMedia,
        })));
        setStatus(status, items.length ? '' : 'Belum ada konten. Tambahkan media pertamamu.', 'info');
    } catch (error) {
        if (error.status !== 401) {
            showRequestError(status, error);
        }
    }
}

async function deleteStudioMedia(id, button) {
    if (!window.confirm('Hapus konten ini? Tindakan ini tidak dapat dibatalkan.')) return;

    const status = document.querySelector('#studio-status');
    const grid = document.querySelector('#studio-grid');
    button.disabled = true;
    button.textContent = 'Menghapus...';

    try {
        await apiFetch(`/creator/studio/media/${id}`, { method: 'DELETE' });
        await loadStudioMedia(grid, status);
    } catch (error) {
        if (error.status !== 401) showRequestError(status, error);
    } finally {
        button.disabled = false;
        button.textContent = 'Hapus';
    }
}

function renderStudio() {
    const main = element('main', { className: 'page-content' });
    const heading = element('section', { className: 'studio-heading' },
        element('p', { className: 'eyebrow' }, 'Creator Studio'),
        element('h1', {}, 'Kelola katalog FlipPlay'),
        element('p', { className: 'hero-copy' }, 'Tambahkan media beserta cover, atau hapus konten yang sudah tidak tersedia.'),
    );
    const formPanel = element('section', { className: 'studio-form-panel' });
    const formStatus = element('p', { className: 'status-message', role: 'status', hidden: true });
    const form = element('form', { className: 'media-form', enctype: 'multipart/form-data' });
    const title = mediaField({ label: 'Judul', name: 'title' });
    const type = mediaField({ label: 'Tipe', name: 'type', type: 'select' });
    const genre = mediaField({ label: 'Genre', name: 'genre' });
    const year = mediaField({ label: 'Tahun rilis', name: 'release_year', type: 'number', min: 1900, max: new Date().getFullYear() });
    const countField = mediaField({ label: 'Jumlah episode', name: 'episodes', type: 'number', min: 1 });
    const image = mediaField({ label: 'Cover (JPG, PNG, WEBP; maks. 2 MB)', name: 'image', type: 'file', required: false, accept: 'image/jpeg,image/png,image/webp' });

    const typeSelect = element('select', { id: 'media-type', name: 'type', required: '' },
        element('option', { value: 'Anime' }, 'Anime'),
        element('option', { value: 'Manga' }, 'Manga'),
    );
    type.field.replaceChild(typeSelect, type.input);
    const chapters = mediaField({ label: 'Jumlah chapter', name: 'chapters', type: 'number', min: 1, required: false });
    const countFieldWrap = element('div', { className: 'field-count' }, countField.field);
    const imagePreview = element('img', { className: 'upload-preview', alt: 'Pratinjau cover', hidden: '' });
    const submit = element('button', { className: 'button', type: 'submit' }, 'Tambah konten');

    const updateCountField = () => {
        const isManga = typeSelect.value === 'Manga';
        countFieldWrap.replaceChildren(isManga ? chapters.field : countField.field);
        const countInput = isManga ? chapters.field.querySelector('input') : countField.input;
        countInput.required = isManga;
        if (isManga) countField.input.value = '';
        else chapters.field.querySelector('input').value = '';
        clearFieldErrors(form);
    };
    typeSelect.addEventListener('change', updateCountField);

    image.input.addEventListener('change', () => {
        const file = image.input.files?.[0];
        if (!file) {
            imagePreview.hidden = true;
            imagePreview.removeAttribute('src');
            return;
        }
        imagePreview.src = URL.createObjectURL(file);
        imagePreview.hidden = false;
    });

    form.append(
        title.field,
        type.field,
        genre.field,
        year.field,
        countFieldWrap,
        image.field,
        imagePreview,
        submit,
    );

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        submit.disabled = true;
        submit.textContent = 'Menyimpan...';
        clearFieldErrors(form);
        setStatus(formStatus, 'Menyimpan konten...');

        try {
            await apiFetch('/creator/studio/media', {
                method: 'POST',
                body: new FormData(form),
            });
            form.reset();
            imagePreview.hidden = true;
            imagePreview.removeAttribute('src');
            updateCountField();
            setStatus(formStatus, 'Konten berhasil ditambahkan dan tersedia di katalog.', 'success');
            await loadStudioMedia(grid, gridStatus);
        } catch (error) {
            if (error.status === 422) showFieldErrors(form, error.body?.errors);
            showRequestError(formStatus, error);
        } finally {
            submit.disabled = false;
            submit.textContent = 'Tambah konten';
        }
    });

    formPanel.append(
        element('h2', {}, 'Tambah konten baru'),
        element('p', { className: 'form-intro' }, 'Field bertanda wajib divalidasi oleh API. Cover bersifat opsional.'),
        formStatus,
        form,
    );

    const listPanel = element('section', { className: 'studio-list' });
    const gridStatus = element('p', { id: 'studio-status', className: 'status-message', role: 'status', hidden: true });
    const grid = element('div', { id: 'studio-grid', className: 'media-grid' });
    listPanel.append(
        element('div', { className: 'section-heading' },
            element('div', {},
                element('p', { className: 'eyebrow' }, 'Konten Anda'),
                element('h2', {}, 'Daftar media'),
            ),
        ),
        gridStatus,
        grid,
    );

    main.append(heading, formPanel, listPanel);
    renderLayout(main);
    loadStudioMedia(grid, gridStatus);
}

async function logout() {
    try {
        await apiFetch('/auth/logout', { method: 'POST', handleUnauthorized: false });
    } catch (error) {
        console.error('Logout API gagal:', error);
    } finally {
        clearSession();
        setNotice('Anda telah logout.');
        window.location.assign('/login');
    }
}

const path = window.location.pathname.replace(/\/+$/, '') || '/';
const role = localStorage.getItem(ROLE_KEY);
const token = localStorage.getItem(TOKEN_KEY);

if (path === '/creator/studio' && (!token || role !== 'creator')) {
    setNotice(token
        ? 'Creator Studio hanya dapat diakses akun creator.'
        : 'Silakan login untuk mengakses Creator Studio.');
    window.location.replace('/login');
} else if (path === '/login') {
    renderAuth('login');
} else if (path === '/register') {
    renderAuth('register');
} else if (path === '/creator/studio') {
    renderStudio();
} else {
    renderHome();
}
