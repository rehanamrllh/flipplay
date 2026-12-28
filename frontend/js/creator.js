import { apiFetch } from './api.js';
import {
    actionButton,
    clearFieldErrors,
    el,
    field,
    layout,
    mediaCard,
    reportRequestError,
    safeImageUrl,
    setStatus,
    showFieldErrors,
    statusMessage,
} from './ui.js';

let studio;
let editingMedia;
let previewUrl;

async function loadStudio() {
    const { grid, listStatus } = studio;
    setStatus(listStatus, 'Memuat media…');
    grid.replaceChildren();
    try {
        const result = await apiFetch('/creator/studio/media');
        const items = Array.isArray(result?.data) ? result.data : [];
        grid.replaceChildren(...items.map((media) => mediaCard(media, {
            showActions: true,
            onEdit: beginEdit,
            onDelete: deleteMedia,
        })));
        setStatus(listStatus, items.length ? '' : 'Belum ada media. Tambahkan judul pertama dari formulir.');
    } catch (error) {
        if (error.status !== 401) reportRequestError(listStatus, error);
    }
}

function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
}

function setCoverPreview(source, alt) {
    const { preview } = studio;
    clearPreview();
    if (!source) {
        preview.hidden = true;
        preview.removeAttribute('src');
        preview.alt = '';
        return;
    }
    if (source.startsWith('blob:')) previewUrl = source;
    preview.src = source;
    preview.alt = alt;
    preview.hidden = false;
}

function setCountField(type, value = '') {
    const { countField, episodes, chapters, form } = studio;
    const isManga = type === 'Manga';
    countField.replaceChildren(isManga ? chapters.wrapper : episodes.wrapper);
    const active = isManga ? chapters.control : episodes.control;
    const inactive = isManga ? episodes.control : chapters.control;
    active.required = true;
    active.value = value;
    inactive.required = false;
    inactive.value = '';
    clearFieldErrors(form);
}

function resetForm() {
    clearPreview();
    studio.form.reset();
    editingMedia = null;
    setCountField(studio.type.control.value);
    setCoverPreview('', '');
    studio.submit.textContent = 'Tambahkan media';
    studio.cancel.hidden = true;
    studio.formTitle.textContent = 'Tambah media';
    setStatus(studio.formStatus, '');
}

function beginEdit(media) {
    const { title, type, genre, year, submit, cancel, formTitle, form, formStatus } = studio;
    editingMedia = media;
    title.control.value = media.title || '';
    type.control.value = media.type || 'Anime';
    genre.control.value = media.genre || '';
    year.control.value = media.release_year || '';
    setCountField(media.type, media.type === 'Manga' ? media.chapters : media.episodes);
    const cover = safeImageUrl(media.image_url);
    setCoverPreview(cover, cover ? `Cover saat ini: ${media.title}` : '');
    formTitle.textContent = 'Ubah media';
    submit.textContent = 'Simpan perubahan';
    cancel.hidden = false;
    setStatus(formStatus, `Mengubah “${media.title}”. Cover lama tetap digunakan jika file baru tidak dipilih.`);
    clearFieldErrors(form);
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function deleteMedia(id, button) {
    if (!window.confirm('Hapus media ini? Tindakan ini tidak dapat dibatalkan.')) return;
    button.disabled = true;
    button.textContent = 'Menghapus…';
    try {
        await apiFetch(`/creator/studio/media/${id}`, { method: 'DELETE' });
        if (editingMedia?.id === id) resetForm();
        await loadStudio();
    } catch (error) {
        if (error.status !== 401) reportRequestError(studio.listStatus, error);
    } finally {
        button.disabled = false;
        button.textContent = 'Hapus';
    }
}

function createForm() {
    const form = document.createElement('form');
    form.className = 'form-stack studio-form';
    const title = field({ name: 'title', label: 'Judul' });
    const type = field({ name: 'type', label: 'Tipe', options: [['Anime', 'Anime'], ['Manga', 'Manga']] });
    const genre = field({ name: 'genre', label: 'Genre' });
    const year = field({
        name: 'release_year',
        label: 'Tahun rilis',
        type: 'number',
        min: 1900,
        max: new Date().getFullYear(),
    });
    const episodes = field({ name: 'episodes', label: 'Jumlah episode', type: 'number', min: 1 });
    const chapters = field({ name: 'chapters', label: 'Jumlah chapter', type: 'number', min: 1 });
    const image = field({
        name: 'image',
        label: 'Cover · JPG, PNG, WEBP · Maks. 2 MB',
        type: 'file',
        required: false,
        accept: 'image/jpeg,image/png,image/webp',
    });
    const countField = el('div', 'count-field');
    const preview = el('img', 'cover-preview');
    preview.hidden = true;
    const submit = actionButton('Tambahkan media', 'button button-full', 'submit');
    const cancel = actionButton('Batal mengubah', 'button button-quiet button-full');
    cancel.hidden = true;
    form.append(title.wrapper, type.wrapper, genre.wrapper, year.wrapper, countField, image.wrapper, preview, submit, cancel);

    return {
        form,
        title,
        type,
        genre,
        year,
        episodes,
        chapters,
        countField,
        image,
        preview,
        submit,
        cancel,
    };
}

function submitForm(event) {
    event.preventDefault();
    const { form, submit, cancel, formStatus } = studio;
    submit.disabled = true;
    cancel.disabled = true;
    submit.textContent = editingMedia ? 'Menyimpan…' : 'Menambahkan…';
    clearFieldErrors(form);
    setStatus(formStatus, editingMedia ? 'Menyimpan perubahan…' : 'Menyimpan media…');

    const body = new FormData(form);
    const wasEditing = Boolean(editingMedia);
    const target = editingMedia ? `/creator/studio/media/${editingMedia.id}` : '/creator/studio/media';
    if (editingMedia) body.set('_method', 'PATCH');
    saveMedia(target, body, wasEditing);
}

async function saveMedia(target, body, wasEditing) {
    const { form, submit, cancel, formStatus } = studio;
    try {
        await apiFetch(target, { method: 'POST', body });
        resetForm();
        setStatus(formStatus, wasEditing ? 'Perubahan berhasil disimpan.' : 'Media berhasil ditambahkan.', 'success');
        await loadStudio();
    } catch (error) {
        if (error.status === 422) showFieldErrors(form, error.body?.errors);
        reportRequestError(formStatus, error);
    } finally {
        submit.disabled = false;
        cancel.disabled = false;
        submit.textContent = editingMedia ? 'Simpan perubahan' : 'Tambahkan media';
    }
}

export function renderStudio(app, onLogout) {
    const main = el('main', 'page-width studio-page');
    const intro = el('section', 'studio-heading');
    intro.append(
        el('p', 'eyebrow', 'FlipPlay · Creator Studio'),
        el('h1', '', 'Ruang kerja kreator.'),
        el('p', '', 'Perbarui detail judul dan cover langsung dari katalog.'),
    );

    const workspace = el('div', 'studio-workspace');
    const panel = el('section', 'studio-panel');
    const formTitle = el('h2', '', 'Tambah media');
    const formStatus = statusMessage();
    const controls = createForm();
    const listPanel = el('section', 'studio-list-panel');
    const listHeading = el('div', 'list-heading');
    listHeading.append(el('p', 'eyebrow', 'Katalog'), el('h2', '', 'Konten yang tersedia'));
    const listStatus = statusMessage();
    const grid = el('div', 'media-grid studio-grid');

    studio = { ...controls, formTitle, formStatus, listStatus, grid };
    setCountField('Anime');
    controls.type.control.addEventListener('change', () => setCountField(controls.type.control.value));
    controls.image.control.addEventListener('change', () => {
        const file = controls.image.control.files?.[0];
        setCoverPreview(file ? URL.createObjectURL(file) : '', file?.name || '');
        clearFieldErrors(controls.form);
    });
    controls.cancel.addEventListener('click', resetForm);
    controls.form.addEventListener('submit', submitForm);

    panel.append(
        formTitle,
        el('p', 'panel-intro', 'Isi detail di bawah. Gambar dapat ditambahkan atau diganti kapan saja.'),
        formStatus,
        controls.form,
    );
    listPanel.append(listHeading, listStatus, grid);
    workspace.append(panel, listPanel);
    main.append(intro, workspace);
    layout(app, main, onLogout);
    loadStudio();
}
