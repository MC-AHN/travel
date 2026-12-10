# Alfajr × Jejak Imani × Ghufran

Website React/Vite dengan API Express yang berjalan sebagai Vercel Function dan database Supabase. Fitur mencakup pendaftaran, pengecekan status pendaftaran, dashboard admin, manajemen paket dan konten website, serta media website di Supabase Storage.

## Menyiapkan Supabase

1. Buat project di Supabase dan simpan Project URL, publishable key, serta secret key.
2. Buka **SQL Editor**, lalu jalankan file di `supabase/migrations/` berurutan berdasarkan nama. Migration pertama membuat skema, berikutnya memberi hak akses API server, dan migration terakhir mengganti autentikasi serta menghapus tabel riwayat status dan sesi lama.
3. Di Storage, migrasi menyiapkan bucket publik `site-media` untuk media website. Bukti transfer tetap disimpan sebagai tautan Google Drive privat, bukan file publik.

Migration terakhir menghapus permanen catatan perubahan status pembayaran yang sudah ada. Pastikan kamu memang tidak memerlukan riwayat tersebut sebelum menjalankannya. Jangan pernah memasukkan secret key ke kode browser, Git, atau variabel dengan awalan `VITE_`.

## Menjalankan lokal

Persyaratan: Node.js 22.12 atau lebih baru.

```bash
npm install
cp .env.example .env
```

Isi `.env` dengan URL dan key dari project Supabase:

```dotenv
VITE_REGISTRATION_API_ENABLED=true
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-publishable-key
SUPABASE_SECRET_KEY=sb_secret_your-secret-key
```

Nama `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, dan `SUPABASE_SECRET_KEY` mengikuti snippet **Connect → Server → `.env`** di Supabase. Vite hanya memasukkan URL project dan publishable key ke bundle browser; secret key tetap berada di server dan dipakai untuk menandatangani JWT admin. Nama lama `SUPABASE_SERVICE_ROLE_KEY` juga masih diterima sebagai pengganti `SUPABASE_SECRET_KEY`.

Jalankan server pengembangan lokal. Website, API, dan hot reload berjalan pada satu alamat:

```bash
npm run dev
```

Buka `http://127.0.0.1:3001`. Server lokal memerlukan koneksi ke project Supabase yang sudah menjalankan migrasi.

Isi awal website dan paket dapat dimasukkan tanpa menimpa konten yang sudah ada:

```bash
npm run db:seed
```

Buat akun admin dari terminal interaktif. Password diminta secara tersembunyi dan minimal 12 karakter:

```bash
npm run admin:create
```

Untuk mengubah password admin yang sudah ada:

```bash
npm run admin:reset -- nama-admin
```

Dashboard admin tersedia di `/admin`. Jalankan tes dan production build dengan:

```bash
npm test
npm run build
```

## Deploy ke Vercel

1. Import repository ke Vercel dan pilih root repository sebagai project directory.
2. Tambahkan environment variables berikut di **Project Settings → Environment Variables** untuk environment yang akan digunakan:
   - `VITE_REGISTRATION_API_ENABLED=true`
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`
3. Deploy. Konfigurasi repository akan menjalankan `npm run build`, menerbitkan `dist/`, dan merutekan `/api/*` ke Vercel Function.
4. Jalankan `npm run db:seed` dan `npm run admin:create` dari terminal lokal yang memiliki `.env` berisi kredensial server Supabase yang sama.

Supabase secret key hanya digunakan oleh API dan perintah admin/seed di server. Jangan mengirim key tersebut lewat chat atau memasukkannya ke repository. Deploy ulang setelah mengubah environment variable yang dipakai saat build.

## Deploy ke DirectAdmin

Branch ini dapat dijalankan sebagai aplikasi Node.js mandiri di DirectAdmin:

1. Gunakan Node.js 22, Application Root di root repository, Application URL pada root domain (path URL kosong), mode `Production`, dan startup file `server/start.js`.
2. Pasang dependencies dari root aplikasi (`npm install` atau tombol **Run NPM Install**).
3. Siapkan environment variables berikut untuk aplikasi dan build:
   - `VITE_REGISTRATION_API_ENABLED=true`
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`
4. Jalankan `npm run build` dari root aplikasi agar folder `dist/` tersedia, lalu `npm run db:seed` untuk menambahkan paket baru dan memperbarui poster sambutan bawaan.
5. Restart aplikasi dan pastikan `/api/health` mengembalikan `{"status":"ok"}`. Jika gagal, periksa koneksi Supabase, migrasi database, dan environment variables.

`SUPABASE_SECRET_KEY` hanya digunakan server dan tidak boleh diberi awalan `VITE_`. Build memerlukan URL Supabase, publishable key, dan flag registrasi agar konfigurasi browser masuk ke bundle. Startup file menyajikan `dist/` dan API Express pada origin yang sama; Vercel tetap memakai konfigurasi serverless yang sudah ada.

## Struktur halaman

Beranda menjadi halaman utama untuk calon jamaah: Hero, ringkasan kepercayaan, layanan, preview paket, keunggulan, dokumentasi perjalanan, testimoni, FAQ, CTA konsultasi, dan teaser Galeri serta Artikel. Katalog lengkap beserta panduan perjalanan ada di `/paket`. Halaman `/tentang` berfokus pada profil dan cerita perusahaan, pendiri, legalitas, serta tim/mutawif. Halaman publik lainnya adalah `/daftar`, `/cek-pendaftaran`, `/galeri`, dan `/artikel`; setiap artikel memiliki URL `/artikel/<slug>`.

Menu utama berisi Beranda, Paket, Daftar, Cek Pendaftaran, Galeri, Artikel, dan Tentang. Footer menyediakan Katalog Paket bersama tautan Tentang, Galeri, dan Artikel dalam bagian Informasi; ringkasan tiga tautan tersebut ditampilkan sebagai teks di samping Kontak. Halaman dimuat terpisah agar kode halaman lain tidak ikut dimuat saat membuka Beranda. Rute publik dan artikel langsung didukung melalui rewrite Vercel.

## Pendaftaran dan CMS

Setiap submit langsung membuat satu pendaftaran terpisah di server dan menghasilkan kode enam digit dengan format `XXX-XXX`. Nomor telepon dapat dimasukkan dengan memilih negara (Indonesia `+62` sebagai default); server menormalkan nomor ke format internasional E.164 untuk penyimpanan dan pencarian. Tidak ada cookie pendaftaran; untuk melihat detail dan status pembayaran setelah halaman ditutup, buka `/cek-pendaftaran` lalu masukkan kode dan nomor telepon yang digunakan saat mendaftar. Tombol WhatsApp membuka chat dengan pesan struk yang sudah disiapkan, tetapi pesan tetap perlu dikirim oleh pengguna. Pembayaran dikonfirmasi manual oleh admin. Dashboard dapat mengelola pendaftar, status pembayaran, paket, media website, galeri, dan artikel. Menu Galeri mendukung tambah/hapus foto atau video, mengganti file media, serta mengedit judul dan deskripsi. Unggahan media menggunakan signed upload ke Supabase Storage agar file tidak melewati batas ukuran request Vercel.

Login admin memakai satu JWT bertanda tangan per akun dengan masa berlaku 12 jam. Token JWT aktif disimpan pada baris admin—tidak dibuat baris sesi baru setiap login. Login baru menggantikan sesi sebelumnya; logout dan reset password mencabut sesi aktif. Isi JWT dapat dibaca pemegang token, tetapi klaimnya tidak dapat diubah tanpa signing secret. Karena token aktif tersimpan di database, lindungi akses dashboard Supabase dan secret key.

Dashboard mengelola pendaftar, paket beserta fasilitas, penggantian foto/video yang sudah dipakai website, dan artikel. Teks website selain data paket dan artikel tidak dapat diedit lewat dashboard. Perubahan status pembayaran tidak menyimpan tabel riwayat; migration autentikasi juga menghapus tabel `admin_sessions` lama.

Sebelum menerima pendaftaran sungguhan, pastikan informasi paket, nomor WhatsApp, rekening, dan konten lain telah dikonfirmasi perusahaan. Data pembayaran tetap memerlukan verifikasi admin.

## Catatan proyek

Ini adalah rekonstruksi/prototipe desain, bukan source code asli website lain dan tidak berafiliasi dengan situs yang menjadi referensi visual. Periksa hak penggunaan aset dan validasi semua informasi perusahaan sebelum publikasi.
