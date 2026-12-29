# FlipPlay

FlipPlay adalah katalog Anime dan Manga dengan API Laravel 12, autentikasi JWT,
role `user`/`creator`, Creator Studio, serta upload cover. Frontend utama adalah
aplikasi statis JavaScript murni di folder `frontend/`, terpisah dari backend.

## Menjalankan project

### Backend

1. Pasang dependency dan salin `.env.example` menjadi `.env`:

   ```bash
   composer install
   ```

2. Atur koneksi database di `.env`. Untuk MySQL, database harus dibuat terlebih
   dahulu melalui phpMyAdmin/MySQL. Mengubah `DB_DATABASE` tidak membuat
   database baru secara otomatis.

3. Siapkan backend:

   ```bash
   php artisan key:generate
   php artisan migrate
   php artisan storage:link
   ```

   Untuk database kosong yang membutuhkan akun dan media demo, jalankan
   `php artisan migrate --seed` sekali. Jika database sudah berisi akun demo,
   jangan seed ulang: `DatabaseSeeder` memakai email tetap dan dapat gagal
   karena duplikat. Hindari `migrate:fresh` jika data perlu dipertahankan.

4. Jalankan API:

   ```bash
   php artisan serve
   ```

### Frontend

Frontend tidak memerlukan build tool atau `npm install`. Jalankan server statis
dari root project:

```bash
php -S 127.0.0.1:5500 -t frontend
```

Buka `http://127.0.0.1:5500`. Alternatifnya, buka `frontend/index.html` dengan
Live Server. Jika memakai port atau alamat backend lain, ubah `API_BASE_URL` di
`frontend/js/config.js`. Pastikan `CORS_ALLOWED_ORIGINS` pada backend
mengizinkan origin frontend.

## Akun demo

| Role | Email | Password |
|---|---|---|
| Creator | `rehan@example.com` | `password` |
| User | `aceng@example.com` | `password` |
| User | `nisa@example.com` | `password` |
| User | `bima@example.com` | `password` |

Registrasi frontend selalu membuat role `user`; role tidak dapat dipilih lewat
form.

## Fitur

- Katalog publik mengambil media dari `GET /api/media`, dengan pagination dan
  loading/error state.
- JavaScript frontend dipisah per tugas: `app.js` untuk route, `auth.js` untuk
  akun, `catalog.js` untuk katalog, `creator.js` untuk Creator Studio, dan
  `ui.js` untuk komponen bersama.
- Login/register menyimpan JWT dan role. Request terpusat melampirkan token.
- Creator Studio hanya muncul untuk role `creator` dan dilindungi route guard.
- Creator dapat menambah media dengan upload cover, mengubah detail atau cover,
  serta menghapus media. Cover dikirim sebagai `FormData`; saat edit frontend
  memakai method spoofing `_method=PATCH`.
- Pengguna login dapat menyimpan atau menghapus media favorit melalui koleksi
  pengguna dan membuka halaman `/koleksi` untuk melihat seluruh media favoritnya.
- Pengguna login dapat membuat tautan berbagi media (berlaku 24 jam dengan token
  acak backend), melihat daftar tautan miliknya di `#/tautan` (termasuk yang
  sudah kedaluwarsa sampai dicabut), dan mencabut tautan miliknya. Siapa pun
  dapat membuka tautan publik di `#/share/{token}` tanpa login untuk melihat
  judul, jenis, dan cover media tanpa informasi pembuat tautan.
- Error validasi ditampilkan per field. Respons 401 mengakhiri sesi dan
  mengarahkan ke login; akses 403 menampilkan pesan tanpa membuat halaman crash.
- Logout memanggil `/api/auth/logout` dan menghapus sesi lokal.

## API dan Postman

Dokumentasi method, endpoint, Auth, Role, dan deskripsi ada di
[docs/API.md](docs/API.md). Import
[postman/FlipPlay.postman_collection.json](postman/FlipPlay.postman_collection.json)
ke Postman untuk mencoba API. Upload menerima JPG, JPEG, PNG, atau WEBP hingga
2 MB.

File upload disimpan pada disk `public` Laravel dan diakses melalui
`/storage/...`; `php artisan storage:link` diperlukan agar URL file dapat
diakses.
