/**
 * Logika jadwal bersama — dipakai oleh Worker (server) dan aplikasi (HP + web).
 * Tidak boleh mengimpor apa pun dari luar folder ini.
 *
 * Konvensi waktu:
 * - Tanggal acara disimpan sebagai string lokal "YYYY-MM-DD".
 * - Slot = satu jam, kuncinya "YYYY-MM-DDTHH" dalam waktu lokal acara.
 * - `zona_menit` = selisih zona waktu acara terhadap UTC dalam menit (WIB = 420).
 */

export type StatusHadir = 'datang' | 'mungkin' | 'belum_bisa';
export type StatusAcara = 'pemilihan' | 'terkunci' | 'selesai';

export const STATUS_HADIR: StatusHadir[] = ['datang', 'mungkin', 'belum_bisa'];
export const MAKS_HARI = 14;
export const MAKS_PESERTA = 150;

export interface AcaraPublik {
  kode: string;
  judul: string;
  lokasi: string | null;
  tanggal_mulai: string;
  tanggal_selesai: string;
  durasi_menit: number;
  /** Jam mulai slot pertama tiap hari (slot = 1 jam, mulai di jam_mulai:menit_mulai). */
  jam_mulai: number;
  /** Batas akhir (eksklusif) dalam jam, juga ditambah menit_mulai. */
  jam_selesai: number;
  /** Menit awal setiap slot: 0, 15, 30, atau 45 (mis. 11.30). */
  menit_mulai: number;
  zona_menit: number;
  status: StatusAcara;
  /** Poster / foto menu (disimpan terenkripsi di relay, potongan ditulis pembuat). */
  foto: FotoAcara[];
  /** Kunci slot awal waktu final, mis. "2026-12-19T19". */
  waktu_final: string | null;
  pembuat_nama: string;
  dibuat_pada: string;
}

export interface FotoAcara {
  id: string;
  /** Jumlah potongan. */
  n: number;
  w: number;
  h: number;
}

export interface PesertaPublik {
  id: string;
  nama: string;
  status_hadir: StatusHadir | null;
  sudah_isi: boolean;
  baru: boolean;
  pembuat: boolean;
  sumber: 'app' | 'browser';
}

export interface DetailAcara {
  acara: AcaraPublik;
  peserta: PesertaPublik[];
  /** Jumlah peserta yang kosong per kunci slot. */
  hitungan: Record<string, number>;
  terisi: number;
  saya: { id: string; nama: string; status_hadir: StatusHadir | null; slot: string[] } | null;
  pengelola: boolean;
  sudah_diingatkan: boolean;
}

export interface RingkasanAcara {
  kode: string;
  judul: string;
  lokasi: string | null;
  tanggal_mulai: string;
  tanggal_selesai: string;
  status: StatusAcara;
  waktu_final: string | null;
  durasi_menit: number;
  menit_mulai: number;
  total: number;
  terisi: number;
  datang: number;
  baru_gabung: string | null;
}

// ---------- tanggal ----------

const pad = (n: number) => (n < 10 ? '0' + n : String(n));

/** "YYYY-MM-DD" → Date UTC tengah malam (dipakai hanya untuk aritmetika hari). */
export function keTanggal(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function dariTanggal(d: Date): string {
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}

export function tambahHari(s: string, n: number): string {
  const d = keTanggal(s);
  d.setUTCDate(d.getUTCDate() + n);
  return dariTanggal(d);
}

export function selisihHari(a: string, b: string): number {
  return Math.round((keTanggal(b).getTime() - keTanggal(a).getTime()) / 86400000);
}

export function validTanggal(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return dariTanggal(keTanggal(s)) === s;
}

/** Hari ini menurut zona waktu tertentu. */
export function hariIni(zonaMenit: number, sekarang = Date.now()): string {
  return dariTanggal(new Date(sekarang + zonaMenit * 60000));
}

export function daftarHari(mulai: string, selesai: string): string[] {
  const n = selisihHari(mulai, selesai);
  const out: string[] = [];
  for (let i = 0; i <= n; i++) out.push(tambahHari(mulai, i));
  return out;
}

/** 0 = Minggu ... 6 = Sabtu */
export function hariKe(s: string): number {
  return keTanggal(s).getUTCDay();
}

export const HARI_PENDEK = ['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB'];
export const HARI_SINGKAT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const HARI_PANJANG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const BULAN_PANJANG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

/** Libur nasional bertanggal tetap (tanggal merah di kalender). */
const LIBUR_TETAP = new Set(['01-01', '05-01', '06-01', '08-17', '12-25']);

export function tanggalMerah(s: string): boolean {
  return hariKe(s) === 0 || LIBUR_TETAP.has(s.slice(5));
}

export function namaBulan(s: string, panjang = false): string {
  const m = Number(s.slice(5, 7)) - 1;
  return (panjang ? BULAN_PANJANG : BULAN_PENDEK)[m];
}

export function tglAngka(s: string): number {
  return Number(s.slice(8, 10));
}

/** "Sab 19 – Jum 25 Des" */
export function labelRentang(mulai: string, selesai: string): string {
  const a = HARI_SINGKAT[hariKe(mulai)] + ' ' + tglAngka(mulai);
  const b = HARI_SINGKAT[hariKe(selesai)] + ' ' + tglAngka(selesai) + ' ' + namaBulan(selesai);
  const blnBeda = mulai.slice(0, 7) !== selesai.slice(0, 7);
  return (blnBeda ? a + ' ' + namaBulan(mulai) : a) + ' – ' + b;
}

/** "19–25" atau "28–3" untuk kotak tanggal di kartu. */
export function labelRentangAngka(mulai: string, selesai: string): string {
  if (mulai === selesai) return String(tglAngka(mulai));
  return tglAngka(mulai) + '–' + tglAngka(selesai);
}

// ---------- slot ----------

export function kunciSlot(tanggal: string, jam: number): string {
  return tanggal + 'T' + pad(jam);
}

export function pecahSlot(k: string): { tanggal: string; jam: number } {
  return { tanggal: k.slice(0, 10), jam: Number(k.slice(11, 13)) };
}

export function daftarSlot(a: Pick<AcaraPublik, 'tanggal_mulai' | 'tanggal_selesai' | 'jam_mulai' | 'jam_selesai'>): string[] {
  const out: string[] = [];
  for (const t of daftarHari(a.tanggal_mulai, a.tanggal_selesai)) {
    for (let j = a.jam_mulai; j < a.jam_selesai; j++) out.push(kunciSlot(t, j));
  }
  return out;
}

/** Kunci slot lokal → ISO UTC. */
export function slotKeUtc(k: string, zonaMenit: number, menit = 0): string {
  const { tanggal, jam } = pecahSlot(k);
  const ms = keTanggal(tanggal).getTime() + jam * 3600000 + menit * 60000 - zonaMenit * 60000;
  return new Date(ms).toISOString();
}

/** "11.30" — jam & menit dalam format Indonesia. */
export function jamLabel(j: number, menit = 0): string {
  const total = j * 60 + menit;
  return pad(Math.floor(total / 60) % 24) + '.' + pad(total % 60);
}

export const MENIT_PILIHAN = [0, 15, 30, 45];

/** Nama zona waktu Indonesia dari selisih UTC (menit). */
export function namaZona(zonaMenit: number): string {
  if (zonaMenit === 420) return 'WIB';
  if (zonaMenit === 480) return 'WITA';
  if (zonaMenit === 540) return 'WIT';
  const j = zonaMenit / 60;
  return 'GMT' + (j >= 0 ? '+' : '') + (Number.isInteger(j) ? j : j.toFixed(1));
}

export function durasiJam(menit: number): number {
  return Math.max(1, Math.round(menit / 60));
}

/** "19.00–22.00" (atau "11.30–14.30" bila menit_mulai = 30) */
export function labelJam(mulai: string, durasiMenit: number, menit = 0): string {
  const { jam } = pecahSlot(mulai);
  return jamLabel(jam, menit) + '–' + jamLabel(jam + durasiJam(durasiMenit), menit);
}

// ---------- jam terbaik ----------

export interface Rekomendasi {
  mulai: string;
  tanggal: string;
  jam: number;
  /** Jumlah orang yang bisa di seluruh rentang durasi. */
  bisa: number;
  total: number;
}

/**
 * Cari jendela berurutan sepanjang durasi acara (dalam hari yang sama) dengan
 * jumlah peserta "bisa" terbanyak. Nilai jendela = minimum hitungan di dalamnya.
 * Urutan: nilai tertinggi, lalu jumlah total jendela, lalu paling awal.
 * Hanya satu rekomendasi per tanggal agar cadangan menawarkan hari lain.
 */
export function cariJamTerbaik(
  a: Pick<AcaraPublik, 'tanggal_mulai' | 'tanggal_selesai' | 'jam_mulai' | 'jam_selesai' | 'durasi_menit'>,
  hitungan: Record<string, number>,
  terisi: number,
  maks = 3,
): Rekomendasi[] {
  const panjang = durasiJam(a.durasi_menit);
  const kandidat: (Rekomendasi & { jumlah: number })[] = [];
  for (const t of daftarHari(a.tanggal_mulai, a.tanggal_selesai)) {
    for (let j = a.jam_mulai; j + panjang <= a.jam_selesai; j++) {
      let min = Infinity;
      let jumlah = 0;
      for (let k = 0; k < panjang; k++) {
        const v = hitungan[kunciSlot(t, j + k)] || 0;
        min = Math.min(min, v);
        jumlah += v;
      }
      if (min > 0) kandidat.push({ mulai: kunciSlot(t, j), tanggal: t, jam: j, bisa: min, total: terisi, jumlah });
    }
  }
  kandidat.sort((x, y) => y.bisa - x.bisa || y.jumlah - x.jumlah || (x.mulai < y.mulai ? -1 : 1));
  const out: Rekomendasi[] = [];
  const dipakai = new Set<string>();
  for (const c of kandidat) {
    if (dipakai.has(c.tanggal)) continue;
    dipakai.add(c.tanggal);
    out.push({ mulai: c.mulai, tanggal: c.tanggal, jam: c.jam, bisa: c.bisa, total: c.total });
    if (out.length >= maks) break;
  }
  return out;
}

/** Apakah jendela yang dimulai dari `mulai` muat di dalam rentang jam acara. */
export function jendelaValid(
  a: Pick<AcaraPublik, 'tanggal_mulai' | 'tanggal_selesai' | 'jam_mulai' | 'jam_selesai' | 'durasi_menit'>,
  mulai: string,
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}$/.test(mulai)) return false;
  const { tanggal, jam } = pecahSlot(mulai);
  if (!validTanggal(tanggal)) return false;
  if (tanggal < a.tanggal_mulai || tanggal > a.tanggal_selesai) return false;
  return jam >= a.jam_mulai && jam + durasiJam(a.durasi_menit) <= a.jam_selesai;
}

export function slotDalamJendela(mulai: string, durasiMenit: number): string[] {
  const { tanggal, jam } = pecahSlot(mulai);
  const out: string[] = [];
  for (let k = 0; k < durasiJam(durasiMenit); k++) out.push(kunciSlot(tanggal, jam + k));
  return out;
}

// ---------- kode ----------

export const ALFABET_KODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalKode(s: string): string {
  return s.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function validKode(s: string): boolean {
  return /^[A-Z0-9]{6}$/.test(s);
}

export function inisial(nama: string): string {
  const kata = nama.trim().split(/\s+/).filter(Boolean);
  if (kata.length >= 2) return (kata[0][0] + kata[1][0]).toUpperCase();
  return (kata[0] || '?').slice(0, 2).toUpperCase();
}
