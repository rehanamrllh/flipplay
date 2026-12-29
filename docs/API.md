# Dokumentasi API FlipPlay

Base URL lokal: `http://127.0.0.1:8000/api`.

Untuk endpoint yang membutuhkan autentikasi, kirim header
`Authorization: Bearer <token>`. Endpoint autentikasi mengembalikan JSON langsung;
resource media menggunakan properti `data`.

| Method | Endpoint | Auth | Role | Deskripsi |
|---|---|---|---|---|
| GET | `/media` | Tidak | Semua | Daftar media dengan pagination; mendukung query `search`. |
| GET | `/media/{id}` | Tidak | Semua | Detail media dan kolektor terkait. |
| POST | `/media` | Bearer | `creator` | Membuat media tanpa upload gambar. |
| PATCH | `/media/{id}` | Bearer | `creator` | Mengubah media. |
| DELETE | `/media/{id}` | Bearer | `creator` | Menghapus media. |
| POST | `/auth/register` | Tidak | Publik | Registrasi akun baru; role selalu `user`. |
| POST | `/auth/login` | Tidak | Publik | Login dan memperoleh JWT beserta informasi user. |
| GET | `/auth/me` | Bearer | User terautentikasi | Menampilkan profil pengguna aktif. |
| POST | `/auth/logout` | Bearer | User terautentikasi | Mencabut token aktif. |
| GET | `/users/{id}/collection` | Tidak | Semua | Melihat koleksi media pengguna. |
| POST | `/users/{id}/collection/{mediaId}` | Tidak | Semua | Menambahkan media ke koleksi; duplikat menghasilkan 409. |
| DELETE | `/users/{id}/collection/{mediaId}` | Tidak | Semua | Menghapus media dari koleksi. |
| GET | `/creator/studio/media` | Bearer | `creator` | Daftar media untuk Creator Studio. |
| GET | `/creator/studio/media/{id}` | Bearer | `creator` | Detail media untuk Creator Studio. |
| POST | `/creator/studio/media` | Bearer | `creator` | Membuat media; mendukung upload field `image`. |
| PATCH | `/creator/studio/media/{id}` | Bearer | `creator` | Mengubah media dan opsional mengganti gambar. |
| DELETE | `/creator/studio/media/{id}` | Bearer | `creator` | Menghapus media dan file gambarnya. |
| POST | `/share-links` | Bearer | User terautentikasi | Membuat tautan berbagi untuk `media_id` dengan token acak 40 karakter dan kedaluwarsa 24 jam dari backend. |
| GET | `/share-links` | Bearer | User terautentikasi | Daftar tautan berbagi milik pengguna (termasuk yang kedaluwarsa sampai dicabut). |
| GET | `/share-links/{token}` | Tidak | Publik | Membuka tautan berbagi; hanya mengembalikan data media tanpa identitas pembuat. |
| DELETE | `/share-links/{id}` | Bearer | Pemilik tautan | Mencabut tautan berbagi milik pengguna sehingga tidak dapat dibuka lagi. |

## Tautan berbagi (Share Links)

- `POST /share-links` hanya menerima `media_id` (`integer`, harus ada di tabel
  `media`). Nilai `token`, `user_id`, atau `expires_at` dari frontend diabaikan.
- Token dibuat oleh backend minimal 20 karakter (40 karakter acak hex), berlaku
  24 jam sejak dibuat. Satu media dapat memiliki lebih dari satu tautan.
- `GET /share-links` hanya menampilkan tautan milik pengguna terautentikasi
  yang belum dicabut. Tautan yang sudah kedaluwarsa tetap muncul dengan
  `is_expired: true` sampai dicabut.
- `GET /share-links/{token}` bersifat publik (tanpa login) dan hanya memuat data
  media (`id`, `title`, `type`, `genre`, `release_year`, `episodes`, `chapters`,
  `image_url`), tanpa `name`, `email`, `user_id`, maupun relasi `users`.
- Tautan yang tidak ditemukan mengembalikan `404`; tautan yang sudah dicabut
  atau kedaluwarsa mengembalikan `410` tanpa data media.
- `DELETE /share-links/{id}` memverifikasi kepemilikan. Mencabut tautan milik
  pengguna lain mengembalikan `403`.
- Untuk keperluan pengujian, kolom `expires_at` pada tabel `share_links` dapat
  diubah langsung di database.

## Data media

Media memerlukan `title`, `type` (`Anime` atau `Manga`), `genre`, dan
`release_year`. Anime memerlukan `episodes`; Manga memerlukan `chapters`.
Creator Studio menerima gambar JPG, JPEG, PNG, atau WEBP hingga 2 MB. Untuk
upload kirim `multipart/form-data` dan jangan menetapkan header
`Content-Type` secara manual. Respons media menyertakan `image_url` bila cover
tersedia.

Kesalahan validasi dikembalikan dengan status 422 dan properti `errors` per
field. Token tidak valid/kedaluwarsa menghasilkan 401, sedangkan role yang
tidak berhak menghasilkan 403.
