# Open Panel

<img src="public/brand/open-panel-mark.png" alt="Ikon Open Panel" width="96">

Panel untuk mengelola lisensi, masa aktif, perangkat, dan credit reseller. Aplikasi memakai Next.js, Supabase, dan tanda tangan Ed25519 untuk response validasi.

## Akses berdasarkan role

| Kemampuan | Owner | Admin | Reseller |
|---|---|---|---|
| Mengelola tool dan preset durasi | Ya | Tidak | Tidak |
| Membuat akun | Admin atau Reseller | Reseller saja | Tidak |
| Mengelola Reseller | Semua | Yang dibuat Admin tersebut | Tidak |
| Membuat key | Gratis, preset atau durasi custom | Gratis, preset aktif Owner saja | Memakai credit, preset aktif saja |
| Melihat key | Semua | Key sendiri | Key sendiri |
| Mengatur credit | Semua Reseller | Tidak | Saldo sendiri dipakai saat generate |
| Melihat log credit | Semua | Reseller yang dibuatnya | Log sendiri |

Admin tidak mendapat akses Owner. Server membatasi akun, key, preset, dan log yang dapat dibaca atau diubah setiap role.

## Menjalankan aplikasi

Gunakan Node.js versi `24.22.1` atau lebih baru. Aplikasi memerlukan project Supabase.

1. Pasang dependensi dan siapkan file environment lokal:

   ```bash
   npm install
   cp .env.example .env.local
   ```

2. Isi kredensial Supabase di `.env.local`. Jalankan isi [`migration.sql`](migration.sql) dari Supabase SQL Editor.
3. Buat keypair Ed25519 dan salin hasilnya ke `.env.local`:

   ```bash
   npm run keypair
   ```

   Simpan `LICENSE_SIGNING_PRIVATE_KEY` hanya di server. Public key dapat dipasang di aplikasi client yang memverifikasi signature.
4. Buat user pertama melalui Supabase Auth, lalu tambahkan profil Owner memakai UUID user tersebut:

   ```sql
   insert into profiles (id, username, email, role, credit, is_active)
   values ('<AUTH_USER_UUID>', '<USERNAME>', '<EMAIL>', 'owner', 0, true);
   ```
5. Jalankan panel:

   ```bash
   npm run dev
   ```

   Buka `http://localhost:3000`.

Untuk instalasi yang sudah berjalan, jalankan migration sebelum deploy versi aplikasi ini. Migration menambahkan role Admin dan relasi `profiles.created_by`, serta memasang policy RLS untuk akses Admin.

## Environment variables

| Variabel | Kegunaan |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Key publik yang tunduk pada RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Akses server. Jangan pernah kirim ke browser |
| `LICENSE_SIGNING_PRIVATE_KEY` | Private key Ed25519 dalam PEM yang di-base64 |
| `LICENSE_SIGNING_PUBLIC_KEY` | Public key Ed25519 dalam PEM yang di-base64 |
| `CRON_SECRET` | Bearer secret untuk endpoint cleanup terjadwal |

## Endpoint validasi

`POST /api/validate` memeriksa key, tool, versi, masa aktif, batas perangkat, dan signature. Body maksimal 2 KB.

```json
{
  "key": "XLVP-AB12-CD34",
  "tool_slug": "contoh-tool",
  "tool_version": "1.0.0",
  "hardware_id": "hash-perangkat-16-karakter-minimum",
  "nonce": "nonce-baru-untuk-request-ini"
}
```

Response sukses berisi `payload` dan `signature`. Client perlu memverifikasi signature Ed25519 atas byte payload hasil decode sebelum mempercayai isinya. Response gagal tidak memiliki signature dan harus dianggap gagal.

Server membatasi request per IP dan per key, memakai `x-real-ip` untuk IP client, serta mencatat percobaan validasi. Di production, pastikan reverse proxy mengisi `x-real-ip` dengan alamat client yang telah diverifikasi. Detail format response dan contoh integrasi tersedia di [`docs/CLIENT_INTEGRATION.md`](docs/CLIENT_INTEGRATION.md).

### Batas dan respons validasi

| Reason | HTTP | Arti |
|---|---:|---|
| `invalid_request` | 400 | Body bukan JSON yang valid, melebihi 2 KB, atau field tidak sesuai format. Key otomatis memakai format `XLVP-XXXX-XXXX`; Owner juga dapat membuat satu key persis sesuai input saat memilih durasi Custom. Format key harus 6–128 karakter, hanya huruf kapital, angka, dan tanda hubung (`-`). `hardware_id` memakai 16–128 karakter dari `A–Z`, `a–z`, angka, `_`, `:`, `.`, atau `-`; `nonce` memakai 16–64 karakter dari `A–Z`, `a–z`, angka, `_`, atau `-`. `tool_slug` dan `tool_version` masing-masing 1–64 karakter. |
| `invalid_key` | 200 | Key tidak ditemukan. Setelah 5 kegagalan `invalid_key` dari IP yang sama dalam 10 menit, detail kegagalan berikutnya disamarkan sebagai `invalid_key`. |
| `key_expired` | 200 | Key telah kedaluwarsa. |
| `key_banned` | 200 | Key diblokir. |
| `wrong_tool` | 200 | Slug tool tidak cocok atau tool tidak aktif. |
| `wrong_version` | 200 | Versi tidak cocok atau tidak aktif. |
| `device_limit_exceeded` | 200 | Batas perangkat tercapai atau pendaftaran perangkat gagal. |
| `rate_limited` | 429 | Batas request terlampaui, atau pencatatan yang diperlukan untuk menghitung batas gagal. |
| `signing_unavailable` | 500 | Private key penandatanganan tidak tersedia atau tidak dapat dibaca. |

Batasnya 30 request per menit per IP dan 15 per menit per key; penghitungannya menggunakan `validation_attempts` di database. Jika sedikitnya 5 hardware ID berbeda ditolak karena batas perangkat untuk key yang sama dalam satu jam, key tersebut otomatis diblokir. Respons gagal tidak ditandatangani; client harus menolaknya.

### Pencatatan, saldo, dan cleanup

- `register_device()` mengunci baris key dengan `FOR UPDATE` saat mendaftarkan perangkat. Dua request yang berebut slot perangkat terakhir tidak sama-sama mendapatkannya.
- Pemotongan credit Reseller hanya berhasil jika saldo di database belum berubah sejak dibaca. Jika pembuatan key gagal setelah saldo dipotong, server mencoba mengembalikan credit melalui `refund_key_generation_credit()`.
- Key dibuat memakai `crypto.randomInt` dan diperiksa terhadap key yang sudah ada sebelum disimpan.
- Cron harian pukul 03:00 UTC menjalankan `/api/cron/cleanup`: menghapus percobaan validasi yang berumur lebih dari 7 hari dan memperbarui status key yang kedaluwarsa. Endpoint ini memerlukan `Authorization: Bearer <CRON_SECRET>`.

## Troubleshooting

| Gejala | Yang perlu diperiksa |
|---|---|
| Tidak bisa login | User ada dan sudah dikonfirmasi di Supabase Auth, serta mempunyai baris `profiles` dengan UUID yang sama. |
| `Profil tidak ditemukan` atau akun dinonaktifkan | Pastikan profil untuk UUID Auth ada dan `profiles.is_active` bernilai `true` jika akun seharusnya aktif. |
| `wrong_version` | `tool_version` pada request harus sama persis dengan nama versi yang terdaftar dan aktif. |
| Reseller tidak bisa membuat key | Periksa credit, status tool dan version, serta preset aktif yang dipilih. |
| Halaman setup menyebut environment Supabase belum diset | Isi URL dan anon key Supabase di `.env.local` (serta service role key untuk server), lalu restart server. |
| Cron mengembalikan 401 | Cocokkan header `Authorization: Bearer ...` dengan `CRON_SECRET` di deployment. |
| `signing_unavailable` | Periksa `LICENSE_SIGNING_PRIVATE_KEY`; buat ulang pasangan key dengan `npm run keypair` bila perlu. |

## Menjalankan pemeriksaan

```bash
npm run test:roles
npm run test:validate
npm run build
```

## Deploy

Deploy sebagai aplikasi Next.js dan isi environment variables yang sama di platform hosting. Migration Supabase harus diterapkan sebelum aplikasi baru menerima trafik. [`vercel.json`](vercel.json) menjadwalkan `/api/cron/cleanup` setiap hari pukul 03:00 UTC; set `CRON_SECRET` di deployment.

## Brand assets

- [`public/brand/open-panel-mark.png`](public/brand/open-panel-mark.png): ikon konsep yang dipilih.
- [`public/brand/open-panel-mark.svg`](public/brand/open-panel-mark.svg): mark SVG untuk ikon aplikasi.
- [`public/brand/open-panel-logo.svg`](public/brand/open-panel-logo.svg): wordmark horizontal.
- [`docs/brand.html`](docs/brand.html): brand sheet dan warna antarmuka.

Versi logo ini adalah draft awal tanpa acuan desain eksternal. Tinjau bentuk, warna, dan keterbacaannya sebelum menganggapnya sebagai identitas final.
