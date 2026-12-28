import { apiFetch, setNotice, storeSession, takeNotice } from './api.js';
import {
    actionButton,
    clearFieldErrors,
    el,
    field,
    layout,
    link,
    reportRequestError,
    setStatus,
    showFieldErrors,
    statusMessage,
} from './ui.js';

function authField(name, title, type, autocomplete) {
    const item = field({ name, label: title, type });
    item.control.autocomplete = autocomplete;
    return item;
}

export function renderAuth(app, mode, onLogout) {
    const registering = mode === 'register';
    const main = el('main', 'auth-page');
    const intro = el('section', 'auth-intro');
    intro.append(
        el('p', 'eyebrow', 'FlipPlay · Akun'),
        el('h1', '', registering ? 'Masuk ke cerita baru.' : 'Lanjutkan jelajahmu.'),
        el('p', '', 'Simpan sesi dengan aman dan akses fitur yang tersedia untuk akunmu.'),
    );

    const panel = el('section', 'auth-panel');
    panel.append(
        el('p', 'eyebrow', registering ? 'Pendaftaran' : 'Login'),
        el('h2', '', registering ? 'Buat akun' : 'Selamat datang'),
    );
    const status = statusMessage();
    const form = document.createElement('form');
    form.className = 'form-stack';

    const name = authField('name', 'Nama', 'text', 'name');
    const email = authField('email', 'Email', 'email', 'email');
    const password = authField('password', 'Password', 'password', registering ? 'new-password' : 'current-password');
    const confirmation = authField('password_confirmation', 'Ulangi password', 'password', 'new-password');
    if (registering) form.append(name.wrapper);
    form.append(email.wrapper, password.wrapper);
    if (registering) form.append(confirmation.wrapper);

    const submit = actionButton(registering ? 'Buat akun' : 'Masuk', 'button button-full', 'submit');
    form.append(submit);
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        submit.disabled = true;
        submit.textContent = registering ? 'Mendaftarkan…' : 'Memeriksa…';
        clearFieldErrors(form);
        setStatus(status, registering ? 'Mendaftarkan akun…' : 'Sedang masuk…');

        try {
            const result = await apiFetch(`/auth/${mode}`, {
                method: 'POST',
                body: Object.fromEntries(new FormData(form).entries()),
                handleUnauthorized: false,
            });
            storeSession(result);
            setNotice(registering
                ? 'Akun berhasil dibuat. Kamu sudah masuk.'
                : `Berhasil masuk sebagai ${result.user.name}.`);
            window.location.hash = '#/';
        } catch (error) {
            if (error.status === 422) showFieldErrors(form, error.body?.errors);
            reportRequestError(status, error);
        } finally {
            submit.disabled = false;
            submit.textContent = registering ? 'Buat akun' : 'Masuk';
        }
    });

    const alternate = el('p', 'form-alternate');
    alternate.append(
        document.createTextNode(registering ? 'Sudah punya akun? ' : 'Belum punya akun? '),
        link(registering ? 'Masuk' : 'Daftar', registering ? '#/login' : '#/register', 'inline-link'),
    );
    panel.append(status, form, alternate);
    main.append(intro, panel);
    layout(app, main, onLogout);

    const notice = takeNotice();
    if (notice) setStatus(status, notice);
}
