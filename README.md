# Alfajr × Jejak Imani × Ghufran — Homepage Design Prototype

React + Vite frontend with an Express/MySQL registration API and an admin CRM/CMS scaffold. The website combines photo-led travel design with structured package information, editorial content, registration, and admin-managed copy and media.

This is a design prototype/reconstruction, not the original source code of the referenced websites and not affiliated with them. It uses dummy/sample content for layout exploration.

## Run locally

Requirements: Node.js 22.12+ (Node 22 LTS).

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. To create a production build:

```bash
npm run build
npm run preview
```

## Local API scaffold

The Node.js API uses MySQL/MariaDB. Create a local database, copy `.env.example` to `.env`, and set the database connection values. Apply the migrations in order:

```bash
mysql -h 127.0.0.1 -u safar_app -p safar_registration < server/migrations/001_create_registration_drafts.sql
mysql -h 127.0.0.1 -u safar_app -p safar_registration < server/migrations/003_finalize_registration_submissions.sql
mysql -h 127.0.0.1 -u safar_app -p safar_registration < server/migrations/004_create_admin_cms.sql
npm run db:seed
npm run admin:create
```

The CRM/CMS migration has not been applied automatically. Run it only after backing up the database and confirming the schema. `npm run db:seed` inserts the bundled site content and sample packages without overwriting existing rows. Create one admin account interactively with a password of at least 12 characters; use `npm run admin:reset -- <username>` if that password needs to be changed. Do not put an admin password in `.env` or source code.

To completely reset a **local development database only**, connect to your local MariaDB/MySQL as a database administrator and recreate `safar_registration`:

```sql
DROP DATABASE IF EXISTS safar_registration;
CREATE DATABASE safar_registration
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

This permanently removes every table and row in that database, including old payment tables. Do not run it against a hosted/production database. Then apply the schema and local seed data from the repository root:

```bash
mysql -h 127.0.0.1 -u safar_app -p safar_registration < server/migrations/001_create_registration_drafts.sql
mysql -h 127.0.0.1 -u safar_app -p safar_registration < server/migrations/003_finalize_registration_submissions.sql
mysql -h 127.0.0.1 -u safar_app -p safar_registration < server/migrations/004_create_admin_cms.sql
npm run db:seed
mysql -h 127.0.0.1 -u safar_app -p safar_registration < server/scripts/seed-local-registrations.sql
npm run admin:create
```

Use the local DB username configured in `.env` if it is not `safar_app`. `server/scripts/seed-local-registrations.sql` adds three clearly marked fake registrations for dashboard testing; it does not create an admin login or represent real customers. To verify, run `SHOW TABLES;` and check `SELECT registration_code, registrant_name, payment_status FROM registration_drafts;` in the `safar_registration` database.

For frontend hot reload during development, start the API and frontend in separate terminals:

```bash
npm run dev:api
npm run dev
```

Vite proxies `/api` requests to the local API server. The API saves and restores a registration draft with a 24-hour, HttpOnly cookie. When submitted, each registration receives a unique registration code and a server-calculated total. Admins can search and export registrations, edit contact/package information, set a manual payment status, and save a private Google Drive proof link. Lunas status requires a valid Drive link. Payment is not automatically verified.

The admin dashboard is available at `/admin`. It also includes package management, a structured editor for website copy and section items, and uploads for public images, MP4 video, and MP3 audio. Public media is stored under `server/uploads`; back up that directory together with the database. Keep transfer evidence in a private Google Drive folder and share it only with admin accounts. The embedded preview may ask the admin to sign in to Google.

To test the complete site locally on a single server, set `VITE_REGISTRATION_API_ENABLED=true` in `.env`, then run:

```bash
npm start
```

`npm start` automatically builds the frontend, sets production mode, and starts one Node.js server that serves both `dist/` and `/api` from the same origin. Open the URL printed by the server (by default `http://localhost:3001/`). On the Node.js host, configure the same production environment and use `server/index.js` as the startup file.

The confirmation page currently displays a dummy account number (`123456789`) for testing only and explicitly tells users not to transfer to it. Replace it with company-approved bank details before accepting real registrations. Users can contact the existing company WhatsApp number to confirm the official account and send proof of transfer. Payment status is not automatically verified; the admin must confirm it manually.

## Deploy to Vercel

The `vercel.json` configuration builds the Vite frontend into `dist/` and rewrites the `/daftar` and `/galeri` routes to the single-page app entry point. The `api/` directory contains a Vercel health-check function. The MySQL registration API currently runs in `server/` for the planned all-in-one JetOrbit deployment.

To deploy the frontend to Vercel, import this Git repository and use the repository root as the project root. Vercel will use `npm run build` and `dist/` from `vercel.json`. The existing GitHub Pages workflow remains unchanged. The MySQL registration and payment API in `server/` is intended for the planned all-in-one JetOrbit deployment; the current Vercel config does not deploy that API.

## Main files

- `src/App.jsx` — homepage sections and interactions: mobile navigation, package filtering/detail modal, interactive package-selection guide, itinerary, FAQ, and WhatsApp CTAs.
- `src/styles.css` — responsive design, layouts, image-led sections, cards, timelines, and mobile styles.
- `src/data.js` — package details transcribed from the promotional artwork in `public/assets/packages/`, plus testimonial content.
- `index.html` — document metadata and fonts.

## Included homepage sections

1. Sticky navigation and visual hero
2. Trust strip
3. Service categories
4. Filterable package catalogue with detail modal
5. Safar Wisata Madina journey editorial with original jamaah documentation
6. Safar Wisata Madina company profile
7. Interactive guide for choosing a package
8. Quick visual tiles for flight, hotel, transport, documents, and costs
9. Visual itinerary timeline
10. Facilities overview
11. Preparation steps
12. Testimonials carousel
13. Editorial/article cards
14. Interactive FAQ
15. Consultation CTA and footer

## Before publishing

- Confirm package dates, prices, hotels, inclusions, and exclusions against current company-approved materials before publishing.
- Replace sample testimonials with verified and approved jamaah feedback.
- Confirm the editorial vision wording and verify the PPIU licensing timeline against company-approved documents before publishing.
- Verify the company WhatsApp number and contact details in the admin content editor or `src/cms/defaultContent.js`.
- Replace remaining remote Unsplash images with approved company-owned/licensed assets.
- Apply and verify the CRM migration, seed the site content, and create the admin account before deploying the dashboard.
- Replace the dummy bank details shown after registration with company-approved instructions before accepting real registrations.

Some bundled sample images use external URLs and Google Fonts, so those assets require an internet connection. Payment is handled manually; no payment gateway or automatic verification is included.

## Deploy to GitHub Pages

The `main` branch is deployed automatically with GitHub Actions. Vite uses relative asset paths so the same build works on GitHub Pages at `/travel/` and on root-domain hosts such as Vercel. The workflow builds the site into `dist/` and publishes that directory.

## Revisi V4 — fondasi tipografi dan cerita jamaah
- Menambah skala tipografi yang lebih mudah dibaca pada navigasi, paragraf, kartu informasi, detail paket, FAQ, artikel, dan tombol.
- Menstabilkan tinggi section Cerita Jamaah dan kotak kutipan agar perpindahan testimoni tidak membuat latar hijau berubah tinggi.
- Kutipan panjang dibatasi hingga lima baris pada kartu untuk menjaga konsistensi layout.
- Hero masih menggunakan gambar pada V4. Penggantian menjadi video latar penuh akan dikerjakan pada tahap berikutnya setelah evaluasi revisi ini.
- Build belum diverifikasi karena dependensi proyek belum terpasang di lingkungan ini. Arsip ZIP telah diuji integritasnya.

## Revisi V5 — video hero dan tipografi
- Hero sekarang memakai video latar lebar penuh dengan teks dan CTA di atasnya.
- Video berjalan tanpa suara, berulang, dan memiliki tombol jeda/putar.
- Poster gambar digunakan sebagai fallback visual; preferensi `prefers-reduced-motion` juga dihormati.
- Skala tipografi dinaikkan agar isi, navigasi, tombol, dan kartu lebih mudah dibaca pada desktop maupun mobile.
- Footage contoh berasal dari Pexels: https://www.pexels.com/video/aerial-view-of-kaaba-and-grand-mosque-in-mecca-35110881/ . Untuk produksi, sebaiknya unduh/siapkan versi MP4 1080p terkompresi dan host di folder `public/videos/` agar performa lebih terkontrol.

## Revisi V10
- Background halaman mengikuti ritme visual yang konsisten: foto/video, hijau tua, lalu abu-abu hangat, berulang pada section utama.
- Background foto pada bagian paket berada di dalam section dan bergerak normal bersama halaman (bukan `background-attachment: fixed`).
- Warna teks dan kartu pada section hijau tua disesuaikan agar kontras tetap jelas.


## Struktur komponen modular (V16)

Setiap section halaman kini berada pada file JSX tersendiri di `src/components/sections/`, sedangkan navigasi dan footer berada di `src/components/layout/`. Komponen bersama `WhatsAppLink`, `SectionHeading`, dan konstanta nomor WhatsApp berada di `src/components/ui/common.jsx`. `src/App.jsx` hanya menyusun urutan komponen halaman.

CSS asli tetap berada di `src/styles.css` dan diimpor melalui entry point yang sudah ada, agar pemisahan struktur React tidak mengubah tampilan atau cascade styling. Data contoh tetap berada di `src/data.js`.
