# Panduan Deploy ke Cloudflare Pages + Cloudflare D1 (Free Tier)

Aplikasi website **PSB NMB 232** sudah siap dideploy ke **Cloudflare Pages** dengan database **Cloudflare D1 (Free Tier)** menggunakan Pages Function bawaan di folder `functions/api/[[path]].ts`.

Semua perubahan teks, gambar (dikompresi otomatis di browser), tautan, dan sandi admin tersimpan aman di **Cloudflare D1** tanpa perlu server PHP, VPS, atau R2 berbayar.

---

## Langkah 1: Login Wrangler & Buat Database D1 (Gratis)

Pastikan Node.js >= 18 sudah terpasang, lalu jalankan di folder proyek:

```bash
npx wrangler login
npx wrangler d1 create psb_nmb_db
```

Perintah di atas akan menghasilkan output berisi `database_id` (UUID). Salin UUID tersebut ke file `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "psb_nmb_db"
database_id = "TEMPATKAN-UUID-DARI-WRANGLER-DI-SINI"
```

---

## Langkah 2: Jalankan Migrasi Tabel D1

Terapkan skema SQL dari `migrations/0001_init.sql` ke database D1 remote:

```bash
npx wrangler d1 migrations apply psb_nmb_db --remote
```

*(Catatan: sistem backend juga otomatis membuat tabel jika belum ada pada akses pertama.)*

---

## Langkah 3: Build Folder Publik & Deploy ke Cloudflare Pages

```bash
npm run build:cloudflare
npx wrangler pages deploy dist-cloudflare --project-name=psb-nmb-232
```

Saat deploying melalui GitHub + Cloudflare Pages Dashboard:
- **Build command**: `npm run build:cloudflare`
- **Build output directory**: `dist-cloudflare`

---

## Langkah 4: Pasang Binding D1 di Cloudflare Dashboard

Jika Anda deploy lewat Cloudflare Dashboard (atau baru pertama kali membuat project Pages):
1. Buka **Cloudflare Dashboard -> Workers & Pages -> psb-nmb-232**.
2. Masuk ke **Settings -> Bindings** (atau **Functions -> D1 database bindings**).
3. Klik **Add** -> pilih **D1 Database**.
4. Isi:
   - **Variable name**: `DB` *(harus persis `DB`)*
   - **D1 database**: pilih `psb_nmb_db`
5. *(Opsional)* Tambahkan Environment Variable secret `ADMIN_PASSCODE` jika ingin menetapkan sandi bawaan dari server, atau biarkan kosong untuk membuat sandi admin pertama langsung dari browser saat membuka **Menu Admin**.
6. Klik **Save**, lalu lakukan re-deploy sekali agar binding aktif.

---

## Ringkasan Kapasitas Free Tier Cloudflare D1
- Penyimpanan gratis hingga **5 GB**, kuota baca **5 juta baris/hari**, dan tulis **100 ribu baris/hari**.
- File `_routes.json` sudah dikonfigurasi agar hanya `/api/*` yang memanggil Cloudflare Function, sehingga pengunjung halaman publik tidak memboroskan kuota Worker harian.
- Gambar yang diunggah dari Dashboard Admin otomatis dikompresi di browser (<= 650 KB) agar muat aman di tabel `media_assets` D1 Free Tier dan dilayani lewat `/api/media/<id>`.
