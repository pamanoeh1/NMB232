# Panduan Deploy ke Cloudflare Workers (Static Assets) + Cloudflare D1 (Free Tier)

Aplikasi website **PSB NMB 232** sudah siap dideploy dengan `npx wrangler deploy` (baik lewat terminal maupun **Cloudflare Workers Builds** dari GitHub) menggunakan entry-point `src/worker.ts`, aset statis `dist-cloudflare`, dan backend CMS di `functions/api/[[path]].ts`.

Semua perubahan teks, artikel, galeri, tautan rapot, dan sandi admin tersimpan aman di **Cloudflare D1** tanpa perlu server PHP, VPS, atau R2 berbayar.

---

## Langkah 1: Login Wrangler & Buat Database D1 (Gratis)

Pastikan Node.js >= 18 sudah terpasang, lalu jalankan di folder proyek:

```bash
npx wrangler login
npx wrangler d1 create psb_nmb_db
```

Perintah di atas akan menghasilkan output berisi `database_id` (UUID). Buka `wrangler.toml`, hapus tanda `#` pada blok `[[d1_databases]]`, lalu tempelkan UUID tersebut:

```toml
[[d1_databases]]
binding = "DB"
database_name = "psb_nmb_db"
database_id = "TEMPEL_UUID_D1_ANDA_DI_SINI"
migrations_dir = "migrations"
```

---

## Langkah 2: Jalankan Migrasi Tabel D1

Terapkan skema SQL dari `migrations/0001_init.sql` ke database D1 remote:

```bash
npx wrangler d1 migrations apply psb_nmb_db --remote
```

*(Catatan: sistem backend juga otomatis membuat tabel jika belum ada pada akses pertama.)*

---

## Langkah 3: Build & Deploy (`wrangler deploy`)

Jalankan build dan deploy Worker + Static Assets:

```bash
npm run build
npx wrangler deploy
```

Saat deploying otomatis melalui GitHub di **Cloudflare Dashboard -> Workers & Pages (Workers Builds)**:
- **Build command**: `npm run build:cloudflare` *(atau biarkan konfigurasi `[build]` di `wrangler.toml`)*
- **Deploy command**: `npx wrangler deploy`

*(Jika masih memakai project Cloudflare Pages lama, gunakan perintah `npx wrangler pages deploy dist-cloudflare --project-name=psb-nmb-232`.)*

---

## Langkah 4: Secret Opsional (`ADMIN_PASSCODE`)

*(Opsional)* Anda dapat menambahkan Environment Variable / Secret `ADMIN_PASSCODE` melalui **Cloudflare Dashboard -> Workers & Pages -> psb-nmb-232 -> Settings -> Variables and Secrets** jika ingin menetapkan sandi bawaan dari server, atau biarkan kosong untuk membuat sandi admin pertama langsung dari browser saat membuka **Menu Admin**. Konfigurasi `keep_vars = true` di `wrangler.toml` menjaga variabel/secret yang disetel di dashboard tetap aman saat deploy ulang.

---

## Ringkasan Kapasitas Free Tier Cloudflare D1
- Penyimpanan gratis hingga **5 GB**, kuota baca **5 juta baris/hari**, dan tulis **100 ribu baris/hari**.
- Konfigurasi `run_worker_first = ["/api/*"]` pada `[assets]` di `wrangler.toml` memastikan hanya permintaan `/api/*` yang menjalankan Worker dan D1, sehingga pengunjung halaman publik langsung dilayani dari edge tanpa memboroskan kuota Worker harian.
- Gambar yang diunggah dari Dashboard Admin otomatis dikompresi di browser (<= 650 KB) agar muat aman di tabel `media_assets` D1 Free Tier dan dilayani lewat `/api/media/<id>`.
