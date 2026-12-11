# Alfajr × Jejak Imani × Ghufran

Website React/Vite dengan API Express, database Supabase, dan konfigurasi deploy untuk Vercel maupun Cloudflare Workers. Fitur mencakup pendaftaran, pengecekan status pendaftaran, dashboard admin, manajemen paket dan konten website, serta media website di Supabase Storage.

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

Vercel Hobby hanya untuk penggunaan personal atau non-komersial menurut [ketentuan Vercel](https://vercel.com/legal/terms#hobby-plan). Untuk website bisnis, gunakan paket yang mengizinkan penggunaan komersial.

## Deploy ke Cloudflare Workers

Worker menyajikan file statis hasil build dan menjalankan API Express pada rute `/api/*`. Cloudflare Free dapat dipakai untuk website komersial, tetapi ketentuannya melarang pengumpulan data kartu kredit pada properti web yang menerima layanan Free. Aplikasi ini tidak mengumpulkan data kartu dan pembayaran saat ini diverifikasi manual.

1. Buat akun Cloudflare, pasang Wrangler dengan `npm install`, lalu login melalui `npx wrangler login`.
2. Isi `.env` memakai URL Supabase dan publishable key seperti pada bagian **Menyiapkan Supabase**. Nilai ini digunakan saat Vite membangun bundle browser; jangan masukkan secret key ke nilai berawalan `VITE_`.
3. Deploy dengan `npm run deploy:cloudflare`. Wrangler akan membuat Worker bernama `safar-wisata-madina-site` dan alamat `workers.dev`.
4. Di pengaturan Worker, tambahkan `SUPABASE_URL` dan `SUPABASE_SECRET_KEY` sebagai **secrets**. Alternatifnya, jalankan `npx wrangler secret put SUPABASE_URL` dan `npx wrangler secret put SUPABASE_SECRET_KEY`; masukkan nilai saat diminta, bukan sebagai argumen perintah.
5. Deploy ulang setelah menambahkan secrets. Pastikan `/api/health` mengembalikan `{"status":"ok"}` dan uji pendaftaran serta login admin sebelum membagikan situs.

Untuk pengujian lokal, buat file `.dev.vars` (file ini diabaikan Git) dengan `SUPABASE_URL` dan `SUPABASE_SECRET_KEY`, lalu jalankan `npm run dev:cloudflare`. Jangan menaruh secret di konfigurasi `wrangler.jsonc`.

Cloudflare Free membatasi pemanggilan Worker; file statis tidak memakai kuota request Worker. Supabase Free juga dapat menjeda project yang tidak aktif selama seminggu, membatasi ukuran database 500 MB dan Storage 1 GB, serta tidak menyediakan backup database terkelola. Paket gratis cocok untuk mulai dan uji trafik kecil, tetapi tidak memberi SLA atau jaminan kesiapan operasional untuk layanan komersial penting.

## Backup ke Google Drive

GitHub Actions membuat backup setiap hari pukul 02:00 UTC lalu mengirim arsip terenkripsi ke Google Drive. Backup mencakup dump skema dan data PostgreSQL dari schema `public` serta semua objek pada bucket Supabase `site-media`. Arsip GPG hanya dapat dibuka memakai `BACKUP_PASSPHRASE`.

Konfigurasi rahasia GitHub yang dibutuhkan pada repository:

- `SUPABASE_DB_URL`: connection string database PostgreSQL.
- `SUPABASE_URL`: URL project Supabase.
- `SUPABASE_SECRET_KEY`: secret key server.
- `BACKUP_PASSPHRASE`: password panjang untuk enkripsi GPG.
- `RCLONE_CONFIG`: konfigurasi rclone untuk remote bernama `gdrive` yang mengarah ke folder Drive pribadi.

Rclone mengunggah ke folder Drive bernama `WisataSafarMadinaBackups/supabase`. Workflow publik tidak menyimpan dump mentah atau secret di kode. Retensi otomatis menghapus arsip Google Drive yang lebih tua dari 30 hari.

### Memulihkan backup

1. Unduh satu file `.tar.gz.gpg` dari Drive. Gunakan komputer tepercaya dengan GPG dan PostgreSQL client terpasang.
2. Dekripsi arsip dengan passphrase backup, lalu ekstrak:

   ```bash
   BACKUP_FILE="/path/to/backup.tar.gz.gpg"
   gpg --output backup.tar.gz --decrypt "$BACKUP_FILE"
   mkdir -p restored
   tar -xzf backup.tar.gz -C restored
   ```

3. Buat project Supabase baru dan jalankan migration di `supabase/migrations/` berurutan untuk menyiapkan tabel, function, akses server, dan bucket `site-media`.
4. Pulihkan data database menggunakan connection string project baru:

   ```bash
   pg_restore --data-only --no-owner --no-acl \
     --dbname="$NEW_SUPABASE_DB_URL" \
     restored/database/public.dump
   ```

5. Unggah kembali isi `restored/storage/` ke bucket `site-media` dengan mempertahankan struktur folder dan nama file. Setelah itu set `SUPABASE_URL`, publishable key, dan secret key baru pada Cloudflare Worker, lalu deploy ulang.

Lakukan uji pemulihan ke project terpisah sebelum mengandalkan backup untuk insiden sungguhan. Jadwal harian berarti perubahan sejak backup terakhir mungkin hilang (hingga sekitar 24 jam). Passphrase tidak dapat dipulihkan dari Drive atau GitHub; simpan terpisah di password manager.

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

## Backup database dan media

Supabase Free tidak menyediakan backup database terjadwal yang dapat diunduh. Sebelum menerima pendaftaran sungguhan, buat ekspor logis rutin—setiap hari jika ada transaksi, atau setidaknya setiap minggu—menggunakan [panduan backup/restore resmi Supabase](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore#back-up-database-using-the-cli). Panduan tersebut memakai Supabase CLI dan Docker serta mengekspor role, skema, dan data secara terpisah.

Simpan hasil backup di lokasi privat di luar repository, batasi aksesnya, enkripsi sebelum mengunggah ke penyimpanan lain, dan uji pemulihan berkala ke project Supabase terpisah. Ekspor berisi nama, nomor WhatsApp, catatan, dan data pendaftaran jamaah; jangan commit, kirim lewat chat, atau taruh di bucket publik.

Dump database tidak mencakup isi file pada Supabase Storage. Salin juga objek bucket `site-media` ke penyimpanan privat terpisah; backup hanya metadata tabel tidak dapat memulihkan foto/video yang terhapus. Simpan migration SQL di Git sebagai backup struktur skema, bukan sebagai pengganti backup data pelanggan. Supabase Pro menyertakan backup harian database dengan retensi 7 hari, tetapi file Storage tetap perlu dicadangkan terpisah.

Sebelum menerima pendaftaran sungguhan, pastikan informasi paket, nomor WhatsApp, rekening, dan konten lain telah dikonfirmasi perusahaan. Data pembayaran tetap memerlukan verifikasi admin.

## Catatan proyek

Ini adalah rekonstruksi/prototipe desain, bukan source code asli website lain dan tidak berafiliasi dengan situs yang menjadi referensi visual. Periksa hak penggunaan aset dan validasi semua informasi perusahaan sebelum publikasi.
