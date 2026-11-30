<img src="logo.svg" width="96" alt="Logo Jadiin">

# Jadiin — penyelaras jadwal nongkrong & rapat (100% gratis, tanpa server)

Satu tautan ke grup WhatsApp, teman tinggal ketik nama dan geser jam kosongnya.
Aplikasi menyorot jam saat **semua orang bisa**, pembuat acara mengunci waktunya,
lalu membuat **kartu undangan 1080×1350** siap dibagikan.

## 📲 Unduh aplikasi

- **Android (APK):** [Releases → apk-terbaru → `jadiin.apk`](https://github.com/hlwone999-cmd/liburan/releases/tag/apk-terbaru)
  (dibangun otomatis oleh GitHub Actions). Di HP: buka tautannya, unduh, izinkan "pasang dari sumber tidak dikenal".
- **Tanpa pasang (browser):** https://jadikan.biz.id — dipakai juga sebagai tautan undangan.

## Kenapa bisa gratis tanpa server/VPS?

| Kebutuhan | Biasanya | Di Jadiin |
| --- | --- | --- |
| Database acara | Server + DB | Relay **Nostr** publik gratis (beberapa sekaligus sebagai cadangan) |
| Keamanan data | Login | Isi dienkripsi **AES-256-GCM** dengan kunci turunan kode acara; hanya pemegang kode/tautan yang bisa membaca |
| Identitas tanpa akun | Session | Setiap HP/browser punya kunci tanda tangan sendiri; peserta hanya bisa menulis datanya sendiri, hanya pembuat yang bisa mengunci waktu |
| 30+ orang mengisi bersamaan | Transaksi DB | Tiap peserta punya event sendiri (replaceable) → tidak saling menimpa |
| Halaman tautan | Hosting | **GitHub Pages** |
| Build aplikasi | Layanan berbayar | **GitHub Actions** |
| Pengingat H-1 & 2 jam | Server push | **Notifikasi lokal** terjadwal di HP |
| "Waktu dikunci", "X baru mengisi", "Ingatkan yang belum isi" | Server push | **Tugas latar belakang** (±15 menit) + saat aplikasi dibuka, cek relay → notifikasi lokal |
| Arsip otomatis | Cron | Tag kedaluwarsa NIP-40 (30 hari setelah acara) |

Cadangan: pembuat acara dan tiap peserta menyimpan salinan datanya sendiri di perangkat dan
otomatis menerbitkannya ulang bila relay kehilangan data.

## Struktur

| Folder | Isi |
| --- | --- |
| `app/` | Expo (React Native) + TypeScript — Android, iPhone, dan web. Rute di `app/src/app`. |
| `app/src/lib/api.ts` | Lapisan data tanpa server (enkripsi, tanda tangan, susun data acara). |
| `app/src/lib/relay.ts` | Klien relay Nostr minimal. |
| `app/src/lib/notif.ts` | Notifikasi lokal + tugas latar belakang. |
| `shared/` | Logika jadwal: slot jam, zona waktu, jam terbaik, format tanggal Indonesia (+ tes). |
| `.github/workflows/android.yml` | Build APK → artifact + rilis `apk-terbaru`. |
| `.github/workflows/pages.yml` | Terbitkan halaman tautan ke GitHub Pages (dari branch `main`). |

## Menjalankan secara lokal

```bash
cd app
npm install
npx expo start          # a = Android, w = web
cd ../shared && npm install && npm test
```

## Catatan & batasan

- Halaman tautan diterbitkan ke branch `gh-pages` dengan domain sendiri **jadikan.biz.id**. DNS domain:
  `A @` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`; `CNAME www` → `hlwone999-cmd.github.io`.
  Lalu di Settings → Pages centang **Enforce HTTPS**.
- Relay publik dikelola komunitas; Jadiin memakai 6 relay sekaligus dan cadangan lokal, tapi tidak ada jaminan
  ketersediaan seperti server berbayar. Daftar relay bisa diganti lewat `EXPO_PUBLIC_RELAYS`.
- Kode acara 6 huruf adalah "kunci rumah": siapa pun yang tahu kode bisa melihat dan ikut mengisi acara itu.
- Notifikasi latar belakang di Android dijalankan sistem kira-kira tiap 15 menit (bisa lebih lambat saat hemat baterai).
  Pengingat H-1 & 2 jam tepat waktu karena dijadwalkan lokal.
- Peserta browser tidak dapat notifikasi; mereka ditawari mengunduh APK.
- iPhone: kode sudah mendukung, tapi memasang aplikasi iPhone di luar App Store butuh akun Apple Developer (berbayar).
  Pengguna iPhone tetap bisa ikut penuh lewat browser.
- Pratinjau tautan di WhatsApp memakai judul umum (tanpa server tidak bisa menyisipkan judul per acara).
