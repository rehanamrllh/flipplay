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
