# Jadiin — penyelaras jadwal nongkrong & rapat

Satu tautan ke grup WhatsApp, teman tinggal ketik nama dan geser jam kosongnya.
Aplikasi menyorot jam saat **semua orang bisa**, pembuat acara mengunci waktunya,
lalu membuat **kartu undangan 1080×1350** siap dibagikan.

Dibangun dari PRD *Aplikasi Penyelaras Jadwal Nongkrong/Rapat* dan desain "Jadiin v2 — Ungu tinta + stabilo".

## Struktur

| Folder | Isi |
| --- | --- |
| `app/` | Aplikasi **Expo (React Native) + TypeScript** untuk Android, iPhone, **dan** halaman tautan di browser (Expo Web). Expo Router, rute di `app/src/app`. |
| `worker/` | **Cloudflare Worker** (Hono + Drizzle ORM) — API, cron pengingat, penyaji halaman web + pratinjau WhatsApp (Open Graph). |
| `worker/migrations/` | Skema **Cloudflare D1** (events, time_slots, participants, availability, push_tokens, reminders). |
| `shared/` | Logika bersama app & worker: slot jam, zona waktu, penghitung "jam terbaik", format tanggal Indonesia. |

### Layar (sesuai desain)

| Rute | Layar |
| --- | --- |
| `/` | Beranda · Acara saya (tombol besar "Bikin acara", "Punya kode?", daftar acara + "X baru gabung") |
| `/buat` | Bikin acara + lembar tautan/kode + Bagikan ke WhatsApp |
| `/a/:kode` | Pintu masuk tautan (ikut tanpa pasang aplikasi) |
| `/a/:kode/isi` | Tandai jam kosong — geser jari, "Salin pola kemarin", "Kosongkan", status hadir |
| `/a/:kode/hasil` | Heatmap + "Semua yang mengisi bisa", Jadikan waktu acara, Ingatkan yang belum isi |
| `/a/:kode/siapa` | Lihat siapa ikut: Datang / Mungkin / Belum bisa / Belum mengisi jam |
| `/a/:kode/kartu` | Kartu undangan 1080×1350 (view-shot di HP, HTML5 Canvas di browser) |

## Cara kerja tanpa akun

- Membuat acara → server mengembalikan **kode pengelola** dan **kode akses** acak; keduanya
  hanya disimpan di perangkat (SecureStore di HP, localStorage di browser). Server hanya menyimpan hash SHA-256.
- Bergabung → cukup nama, server memberi kode akses peserta.
- **Mode tamu pembuat acara**: di layar Hasil ada "Salin tautan pengelola" (`/a/kode?kelola=…`) untuk
  mengelola acara dari perangkat/browser lain.
- Simpan jam kosong menulis ulang baris milik peserta itu saja dalam satu batch atomik D1,
  jadi 30+ peserta yang menyimpan bersamaan tidak saling menimpa.

## Menjalankan secara lokal

```bash
# 1) API + database lokal
cd worker
npm install
npm run db:migrate:local
npm run dev                # http://localhost:8787

# 2) Aplikasi
cd ../app
npm install
cp .env.example .env       # isi EXPO_PUBLIC_API_URL (mis. http://IP-laptop:8787 untuk HP)
npx expo start             # tekan a / i, atau --web
```

Untuk mencoba halaman tautan persis seperti produksi (web + API satu domain):
`cd app && npm run build:web`, lalu `cd ../worker && npm run dev` dan buka `http://localhost:8787`.

Tes: `cd worker && npm test` · Typecheck: `npm run typecheck` (di `app/` dan `worker/`).

## Peluncuran

1. **Database**: `npx wrangler d1 create jadiin` → salin `database_id` ke `worker/wrangler.toml`, lalu `npm run db:migrate:remote`.
2. **Web + API**: `cd app && npm run build:web && cd ../worker && npm run deploy`. Hubungkan domain (mis. `jadiin.app`) ke Worker.
   Halaman web disajikan sebagai Workers Static Assets (gratis, tanpa batas bandwidth) — setara Cloudflare Pages, tapi satu domain dengan API.
3. **Pengingat**: cron `*/5 * * * *` sudah ada di `wrangler.toml`. Opsional: `npx wrangler secret put EXPO_ACCESS_TOKEN`.
4. **Aplikasi HP**: `npx eas-cli@latest init` (mengisi `extra.eas.projectId`, wajib untuk token push), lalu
   `eas build -p android` / `-p ios`, dan `eas submit`. Anggaran toko: Google Play ±US$25 sekali, App Store US$99/tahun.
5. **Tautan langsung membuka aplikasi** (App Links / Universal Links): sajikan `/.well-known/assetlinks.json` dan
   `/.well-known/apple-app-site-association` dari `app/public/.well-known/` dengan SHA-256 sertifikat dan Team ID Anda.
   Domain dan bundle id (`app.jadiin`) ada di `app/app.json`.

## Catatan keputusan

- **Slot = 1 jam**; rentang jam harian dipilih saat membuat acara (Siang–malam 13–23, Pagi–sore 08–18, Seharian 08–23),
  rentang tanggal 1–14 hari. Jam terbaik = jendela sepanjang durasi acara dengan jumlah orang "bisa" terbanyak.
- "Semua bisa" dihitung dari peserta yang sudah mengisi dan statusnya bukan *Belum bisa*.
- Status hadir tetap bisa diubah setelah waktu dikunci (mengikuti desain layar "Siapa ikut");
  jam kosong hanya bisa diubah selama acara masih tahap pemilihan.
- "Ingatkan yang belum isi" hanya bisa sekali per acara. Peserta browser tidak punya push, jadi
  aplikasi menawarkan "Colek di WhatsApp" berisi nama yang belum isi.
- Acara diarsip (dihapus) 30 hari setelah tanggal acara lewat.
- Font Archivo (lebar/ramping), Plus Jakarta Sans, IBM Plex Mono di-subset ke Latin agar halaman tautan ringan.
- Belum ada pembatasan laju (rate limit) per IP; tambahkan Cloudflare Rate Limiting sebelum rilis publik.
