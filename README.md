# DocuFlow

Konversi prototipe `index.html` menjadi **backend Hono + Drizzle ORM** (Cloudflare D1 *atau* Supabase Postgres) dan **frontend React Native Web (Expo) dengan Material Design 3** (react-native-paper).

```
apps/api   Hono + Drizzle · JWT · RBAC · R2/Supabase Storage · Cron kedaluwarsa
apps/web   Expo (RN Web) · MD3 light/dark · React Query
```

## Jalankan lokal (D1)

```bash
npm install
cd apps/api
cp .dev.vars.example .dev.vars              # isi JWT_SECRET
npx wrangler d1 create docuflow             # salin database_id ke wrangler.toml
npm run db:migrate:local
npm run seed:sql && npx wrangler d1 execute docuflow --local --file=drizzle/seed.sql   # opsional: data demo
npm run dev                                 # http://localhost:8787

cd ../web
cp .env.example .env                        # EXPO_PUBLIC_API_URL
npm run web
```
Akun demo (dari seed): `lucky@ommerdd.com` / `password123` (Admin). Tanpa seed, **pendaftar pertama otomatis Admin**.

## Pakai Supabase

1. Buat project Supabase, ambil connection string *pooler* (port 6543).
2. `cd apps/api && cp .env.example .env` (isi `DATABASE_URL`, `JWT_SECRET`).
3. `npm run db:migrate:pg` lalu (opsional) `psql "$DATABASE_URL" -f drizzle/seed.sql`.
4. Jalankan `npm run dev:node`, atau deploy ke Workers: hapus blok `[[d1_databases]]` di `wrangler.toml`, `wrangler secret put DATABASE_URL`.

Kode memilih database otomatis: binding `DB` ada → D1; selain itu `DATABASE_URL` → Postgres.

## Menyimpan file dokumen
Aktifkan salah satu: R2 (`[[r2_buckets]] binding="FILES"`) atau Supabase Storage (`SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_BUCKET`, bucket privat). Tanpa keduanya, metadata dokumen tetap tersimpan tetapi file tidak.

## API ringkas (`/api`)
| | |
|---|---|
| `POST /auth/register · /auth/login`, `GET /auth/me` | Autentikasi (JWT 12 jam) |
| `GET /documents?q&category&status&dept` · `GET /documents/:id` | Semua peran |
| `POST /documents` · `POST /documents/:id/revisions` (multipart) | Admin, Editor |
| `POST /documents/:id/approve · /reject` | Admin, Approver (bukan dokumen sendiri, kecuali Admin) |
| `POST /documents/:id/download-link` → `GET /files/:id?token=` | Tautan unduh 60 detik |
| `GET /dashboard · /logs · /notifications`, `POST /notifications/:id/read · /read-all` | Semua peran |
| `GET/POST/PATCH /users` | Admin |
| `POST /jobs/expiry-scan` | Admin (juga dijalankan Cron harian) |

## Perbedaan dari prototipe (disengaja)
- Peran kini **ditegakkan server**; "Simulasi Peran" dihapus. Register publik selalu **Viewer** (Admin menaikkan peran).
- Auth memakai JWT + PBKDF2 sendiri (bukan Supabase Auth) agar identik di D1 dan Supabase.
- Versi naik per minor (`v1.9 → v1.10`), tidak lagi float. Revisi ditolak bila masih ada versi Pending.
- Notifikasi per-pengguna (status baca terpisah); notifikasi kedaluwarsa dibuat otomatis oleh pemindai, bukan data statis.
- Tolak dokumen punya alasan opsional.

## Catatan teknis
- Satu skema, dua dialek: `schema.sqlite.ts` ↔ `schema.pg.ts` harus selalu sinkron. Tanggal disimpan sebagai teks ISO di keduanya.
- D1 tidak punya transaksi; persetujuan dibuat aman-gagal (versi baru dipromosikan dulu, lalu versi lama diarsipkan).
- `npm test` (apps/api) menjalankan tes asap end-to-end terhadap SQLite in-memory.
