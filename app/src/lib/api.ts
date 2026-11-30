/**
 * Lapisan data TANPA SERVER.
 *
 * Semua data acara disimpan sebagai event Nostr (kind 30078) di relay publik gratis.
 * - Kode 6 huruf menurunkan dua hal: `tag` (alamat data di relay) dan `kunci` AES-256-GCM.
 *   Isi event selalu terenkripsi, jadi relay/orang lain tanpa kode tidak bisa membacanya.
 * - Pembuat acara memegang kunci tanda tangan (kode pengelola). Hanya dia yang bisa
 *   mengubah data acara (kunci waktu, buka lagi, ingatkan).
 * - Setiap peserta punya kunci tanda tangan sendiri dan menulis event miliknya sendiri
 *   (parameterized replaceable), sehingga 30+ orang yang menyimpan bersamaan tidak saling menimpa.
 */
import { Platform } from 'react-native';
import { finalizeEvent, generateSecretKey, getPublicKey, type Event } from 'nostr-tools/pure';
import { gcm } from '@noble/ciphers/aes.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, randomBytes } from '@noble/hashes/utils.js';
import { base64 } from '@scure/base';
import {
  ALFABET_KODE,
  MAKS_HARI,
  MAKS_PESERTA,
  STATUS_HADIR,
  daftarSlot,
  durasiJam,
  hariIni,
  jendelaValid,
  normalKode,
  selisihHari,
  slotKeUtc,
  tambahHari,
  validKode,
  validTanggal,
  type AcaraPublik,
  type DetailAcara,
  type FotoAcara,
  type PesertaPublik,
  type RingkasanAcara,
  type StatusAcara,
  type StatusHadir,
} from '@shared';
import { ambil, terbitkan } from './relay';
import { ambilIkatan, simpanIkatan, type Ikatan } from './identitas';
import { baca, tulis } from './simpan';

export class GalatApi extends Error {
  constructor(
    pesan: string,
    public status: number,
  ) {
    super(pesan);
  }
}

export const sumber = Platform.OS === 'web' ? 'browser' : 'app';

const KIND = 30078;
const BARU_MS = 24 * 3600000;
const ARSIP_HARI = 30;

// ---------- data terenkripsi ----------

export interface IsiAcara {
  v: 1;
  judul: string;
  lokasi: string | null;
  tanggal_mulai: string;
  tanggal_selesai: string;
  durasi_menit: number;
  jam_mulai: number;
  jam_selesai: number;
  /** 0/15/30/45 — tidak ada di acara versi awal (berarti 0). */
  menit_mulai?: number;
  foto?: FotoAcara[];
  zona_menit: number;
  status: 'pemilihan' | 'terkunci';
  waktu_final: string | null;
  pembuat_nama: string;
  dibuat_pada: string;
  diingatkan_pada: string | null;
}

export interface IsiPeserta {
  v: 1;
  nama: string;
  status_hadir: StatusHadir | null;
  /** Bitmask base64 atas daftarSlot(acara). */
  slot: string;
  sumber: 'app' | 'browser';
  dibuat_pada: string;
}

const enc = new TextEncoder();
function utf8Dekode(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; ) {
    const c = b[i++];
    if (c < 0x80) s += String.fromCharCode(c);
    else if (c < 0xe0) s += String.fromCharCode(((c & 0x1f) << 6) | (b[i++] & 0x3f));
    else if (c < 0xf0) s += String.fromCharCode(((c & 0x0f) << 12) | ((b[i++] & 0x3f) << 6) | (b[i++] & 0x3f));
    else {
      const cp = (((c & 0x07) << 18) | ((b[i++] & 0x3f) << 12) | ((b[i++] & 0x3f) << 6) | (b[i++] & 0x3f)) - 0x10000;
      s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    }
  }
  return s;
}

const turunan = (label: string, kode: string) => sha256(enc.encode(`jadiin/v1/${label}/${kode}`));
export const tagAcara = (kode: string) => bytesToHex(turunan('tag', kode)).slice(0, 40);
const kunciAcara = (kode: string) => turunan('kunci', kode);

function kunciKe(isi: unknown, kunci: Uint8Array): string {
  const nonce = randomBytes(12);
  const ct = gcm(kunci, nonce).encrypt(enc.encode(JSON.stringify(isi)));
  const gabung = new Uint8Array(12 + ct.length);
  gabung.set(nonce);
  gabung.set(ct, 12);
  return base64.encode(gabung);
}

function bukaDari<T>(teks: string, kunci: Uint8Array): T | null {
  try {
    const b = base64.decode(teks);
    return JSON.parse(utf8Dekode(gcm(kunci, b.subarray(0, 12)).decrypt(b.subarray(12)))) as T;
  } catch {
    return null;
  }
}

function kunciBytes(data: Uint8Array, kunci: Uint8Array): string {
  const nonce = randomBytes(12);
  const ct = gcm(kunci, nonce).encrypt(data);
  const gabung = new Uint8Array(12 + ct.length);
  gabung.set(nonce);
  gabung.set(ct, 12);
  return base64.encode(gabung);
}

function bukaBytes(teks: string, kunci: Uint8Array): Uint8Array | null {
  try {
    const b = base64.decode(teks);
    return gcm(kunci, b.subarray(0, 12)).decrypt(b.subarray(12));
  } catch {
    return null;
  }
}

export function keBitmask(semua: string[], dipilih: Iterable<string>): string {
  const idx = new Map(semua.map((k, i) => [k, i]));
  const b = new Uint8Array(Math.ceil(semua.length / 8));
  for (const k of dipilih) {
    const i = idx.get(k);
    if (i !== undefined) b[i >> 3] |= 1 << (i & 7);
  }
  return base64.encode(b);
}

export function dariBitmask(semua: string[], teks: string): string[] {
  if (!teks) return [];
  let b: Uint8Array;
  try {
    b = base64.decode(teks);
  } catch {
    return [];
  }
  return semua.filter((_, i) => (b[i >> 3] ?? 0) & (1 << (i & 7)));
}

// ---------- penerbitan ----------

async function waktuEvent(): Promise<number> {
  // created_at harus naik agar versi terbaru selalu menang di relay.
  const lalu = Number((await baca('jadiin_waktu_terbit')) || 0);
  const t = Math.max(Math.floor(Date.now() / 1000), lalu + 1);
  await tulis('jadiin_waktu_terbit', String(t));
  return t;
}

function kedaluwarsa(a: IsiAcara): number {
  const batas = a.waktu_final
    ? new Date(slotKeUtc(a.waktu_final, a.zona_menit, a.menit_mulai ?? 0)).getTime() + (ARSIP_HARI * 24 * 60 + a.durasi_menit) * 60000
    : new Date(slotKeUtc(tambahHari(a.tanggal_selesai, ARSIP_HARI + 1) + 'T00', a.zona_menit)).getTime();
  return Math.floor(batas / 1000);
}

async function terbit(sk: Uint8Array, d: string, isi: unknown, kunci: Uint8Array, exp: number): Promise<Event> {
  const ev = finalizeEvent(
    {
      kind: KIND,
      created_at: await waktuEvent(),
      tags: [
        ['d', d],
        ['expiration', String(exp)],
      ],
      content: kunciKe(isi, kunci),
    },
    sk,
  );
  await terbitkan(ev);
  return ev;
}

// ---------- membaca & menyusun ----------

interface Keadaan {
  kode: string;
  acara: IsiAcara;
  pembuat: string;
  peserta: Map<string, IsiPeserta>;
}

function susun(kode: string, events: Event[], ikatan: Ikatan | null): Keadaan | null {
  const tag = tagAcara(kode);
  const kunci = kunciAcara(kode);
  const defs: { ev: Event; isi: IsiAcara }[] = [];
  const ps = new Map<string, { ev: Event; isi: IsiPeserta }>();
  for (const ev of events) {
    const d = ev.tags.find((t) => t[0] === 'd')?.[1];
    if (d === tag) {
      const isi = bukaDari<IsiAcara>(ev.content, kunci);
      if (isi?.v === 1) defs.push({ ev, isi });
    } else if (d === tag + ':p') {
      const isi = bukaDari<IsiPeserta>(ev.content, kunci);
      const lama = ps.get(ev.pubkey);
      if (isi?.v === 1 && (!lama || ev.created_at > lama.ev.created_at)) ps.set(ev.pubkey, { ev, isi });
    }
  }

  // Pembuat sah = penulis definisi acara yang paling awal dibuat.
  let pembuat: string | null = null;
  let acara: IsiAcara | null = null;
  if (defs.length) {
    defs.sort((x, y) => (x.isi.dibuat_pada < y.isi.dibuat_pada ? -1 : x.isi.dibuat_pada > y.isi.dibuat_pada ? 1 : x.ev.created_at - y.ev.created_at));
    pembuat = defs[0].ev.pubkey;
    const milik = defs.filter((x) => x.ev.pubkey === pembuat).sort((x, y) => y.ev.created_at - x.ev.created_at);
    acara = milik[0].isi;
  }
  // Cadangan lokal milik pembuat bila relay kehilangan data.
  if (ikatan?.kelola && ikatan.cacheAcara) {
    const pk = getPublicKey(hexToBytes(ikatan.kelola));
    if (!pembuat || pembuat === pk) {
      if (!acara || (ikatan.cacheAcaraT ?? 0) > (defs.find((x) => x.isi === acara)?.ev.created_at ?? 0)) acara = ikatan.cacheAcara;
      pembuat = pk;
    }
  }
  if (!acara || !pembuat) return null;

  const peserta = new Map<string, IsiPeserta>();
  for (const [pk, v] of ps) peserta.set(pk, v.isi);
  if (ikatan?.pid && ikatan.cacheSaya) {
    const ada = ps.get(ikatan.pid);
    if (!ada || (ikatan.cacheSayaT ?? 0) > ada.ev.created_at) peserta.set(ikatan.pid, ikatan.cacheSaya);
  }
  return { kode, acara, pembuat, peserta };
}

function statusAcara(a: IsiAcara): StatusAcara {
  if (a.status === 'terkunci' && a.waktu_final) {
    const akhir = new Date(slotKeUtc(a.waktu_final, a.zona_menit, a.menit_mulai ?? 0)).getTime() + a.durasi_menit * 60000;
    if (akhir < Date.now()) return 'selesai';
  }
  return a.status;
}

function keAcaraPublik(k: Keadaan): AcaraPublik {
  const a = k.acara;
  return {
    kode: k.kode,
    judul: a.judul,
    lokasi: a.lokasi,
    tanggal_mulai: a.tanggal_mulai,
    tanggal_selesai: a.tanggal_selesai,
    durasi_menit: a.durasi_menit,
    jam_mulai: a.jam_mulai,
    jam_selesai: a.jam_selesai,
    menit_mulai: a.menit_mulai ?? 0,
    foto: a.foto ?? [],
    zona_menit: a.zona_menit,
    status: statusAcara(a),
    waktu_final: a.waktu_final,
    pembuat_nama: a.pembuat_nama,
    dibuat_pada: a.dibuat_pada,
  };
}

function keDetail(k: Keadaan, ikatan: Ikatan | null): DetailAcara {
  const semua = daftarSlot(k.acara);
  const hitungan: Record<string, number> = {};
  const batasBaru = new Date(Date.now() - BARU_MS).toISOString();
  const daftar: PesertaPublik[] = [];
  let saya: DetailAcara['saya'] = null;
  const urut = [...k.peserta.entries()].sort((x, y) => (x[1].dibuat_pada < y[1].dibuat_pada ? -1 : 1));
  for (const [pk, p] of urut) {
    const slot = dariBitmask(semua, p.slot);
    for (const s of slot) hitungan[s] = (hitungan[s] || 0) + 1;
    const pembuat = pk === k.pembuat;
    daftar.push({
      id: pk,
      nama: p.nama,
      status_hadir: p.status_hadir,
      sudah_isi: p.status_hadir !== null,
      baru: !pembuat && p.dibuat_pada > batasBaru,
      pembuat,
      sumber: p.sumber,
    });
    if (ikatan?.pid === pk) saya = { id: pk, nama: p.nama, status_hadir: p.status_hadir, slot };
  }
  const pengelola = !!ikatan?.kelola && getPublicKey(hexToBytes(ikatan.kelola)) === k.pembuat;
  return {
    acara: keAcaraPublik(k),
    peserta: daftar,
    hitungan,
    terisi: daftar.filter((p) => p.sudah_isi && p.status_hadir !== 'belum_bisa').length,
    saya,
    pengelola,
    sudah_diingatkan: !!k.acara.diingatkan_pada,
  };
}

async function muatBanyak(kodeList: string[]): Promise<Map<string, Keadaan>> {
  const tags = kodeList.flatMap((k) => [tagAcara(k), tagAcara(k) + ':p']);
  const events = tags.length ? await ambil([{ kinds: [KIND], '#d': tags }]) : [];
  const out = new Map<string, Keadaan>();
  for (const kode of kodeList) {
    const k = susun(kode, events, await ambilIkatan(kode));
    if (k && kedaluwarsa(k.acara) * 1000 > Date.now()) out.set(kode, k);
  }
  return out;
}

async function muat(kodeMentah: string): Promise<{ k: Keadaan; ikatan: Ikatan | null }> {
  const kode = normalKode(kodeMentah);
  if (!validKode(kode)) throw new GalatApi('Kode acara tidak valid.', 404);
  const k = (await muatBanyak([kode])).get(kode);
  if (!k) throw new GalatApi('Acara tidak ditemukan atau sudah diarsipkan. Cek internetmu atau kodenya.', 404);
  const ikatan = await ambilIkatan(kode);
  sembuhkan(k, ikatan);
  return { k, ikatan };
}

/** Bila relay kehilangan data milik perangkat ini, terbitkan ulang dari cadangan lokal. */
function sembuhkan(k: Keadaan, ikatan: Ikatan | null) {
  if (!ikatan) return;
  const kunci = kunciAcara(k.kode);
  const tag = tagAcara(k.kode);
  const t = Math.floor(Date.now() / 1000);
  if (ikatan.kelola && ikatan.cacheAcara && (ikatan.cacheAcaraT ?? 0) < t - 6 * 3600) {
    terbit(hexToBytes(ikatan.kelola), tag, ikatan.cacheAcara, kunci, kedaluwarsa(ikatan.cacheAcara))
      .then((ev) => simpanIkatan(k.kode, { cacheAcaraT: ev.created_at }))
      .catch(() => undefined);
  }
  if (ikatan.akses && ikatan.cacheSaya && (ikatan.cacheSayaT ?? 0) < t - 6 * 3600) {
    terbit(hexToBytes(ikatan.akses), tag + ':p', ikatan.cacheSaya, kunci, kedaluwarsa(k.acara))
      .then((ev) => simpanIkatan(k.kode, { cacheSayaT: ev.created_at }))
      .catch(() => undefined);
  }
}

// ---------- validasi ----------

function bersih(v: unknown, maks: number): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, maks) : null;
}

function kodeBaru(): string {
  const b = randomBytes(12);
  let s = '';
  for (const x of b) {
    if (x < 256 - (256 % ALFABET_KODE.length)) s += ALFABET_KODE[x % ALFABET_KODE.length];
    if (s.length === 6) break;
  }
  return s.length === 6 ? s : kodeBaru();
}

async function terbitPeserta(kode: string, sk: Uint8Array, isi: IsiPeserta, acara: IsiAcara) {
  const ev = await terbit(sk, tagAcara(kode) + ':p', isi, kunciAcara(kode), kedaluwarsa(acara));
  await simpanIkatan(kode, { cacheSaya: isi, cacheSayaT: ev.created_at });
}

async function terbitAcara(kode: string, sk: Uint8Array, acara: IsiAcara) {
  const ev = await terbit(sk, tagAcara(kode), acara, kunciAcara(kode), kedaluwarsa(acara));
  await simpanIkatan(kode, { cacheAcara: acara, cacheAcaraT: ev.created_at });
}

function wajibPengelola(k: Keadaan, ikatan: Ikatan | null, pesan: string): Uint8Array {
  if (!ikatan?.kelola) throw new GalatApi(pesan, 403);
  const sk = hexToBytes(ikatan.kelola);
  if (getPublicKey(sk) !== k.pembuat) throw new GalatApi(pesan, 403);
  return sk;
}

// ---------- API (bentuk sama dengan versi server sebelumnya) ----------

export interface InputAcara {
  judul: string;
  nama: string;
  lokasi?: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  durasi_menit: number;
  jam_mulai: number;
  jam_selesai: number;
  menit_mulai: number;
  foto?: { base64: string; w: number; h: number }[];
}

/** Satu potongan foto ≈ 24 KB agar diterima relay yang membatasi ukuran event. */
const POTONGAN = 24000;
const dPotongan = (kode: string, id: string, i: number) => `${tagAcara(kode)}:f:${id}:${i}`;

async function unggahFoto(kode: string, sk: Uint8Array, f: { base64: string; w: number; h: number }, exp: number): Promise<FotoAcara> {
  const data = base64.decode(f.base64);
  const id = bytesToHex(randomBytes(6));
  const n = Math.ceil(data.length / POTONGAN);
  const kunci = kunciAcara(kode);
  const tugas: Promise<unknown>[] = [];
  for (let i = 0; i < n; i++) {
    const ev = finalizeEvent(
      {
        kind: KIND,
        created_at: await waktuEvent(),
        tags: [
          ['d', dPotongan(kode, id, i)],
          ['expiration', String(exp)],
        ],
        content: kunciBytes(data.subarray(i * POTONGAN, (i + 1) * POTONGAN), kunci),
      },
      sk,
    );
    tugas.push(terbitkan(ev));
    if (tugas.length >= 4) await Promise.all(tugas.splice(0));
  }
  await Promise.all(tugas);
  return { id, n, w: f.w, h: f.h };
}

const cacheFoto = new Map<string, string>();

/** Ambil & rakit foto acara → data URI JPEG. Hanya potongan yang ditandatangani pembuat yang dipakai. */
export async function ambilFoto(kode: string, pembuat: string, f: FotoAcara): Promise<string | null> {
  const kunciCache = kode + f.id;
  if (cacheFoto.has(kunciCache)) return cacheFoto.get(kunciCache)!;
  const ds = Array.from({ length: f.n }, (_, i) => dPotongan(kode, f.id, i));
  const evs = await ambil([{ kinds: [KIND], authors: [pembuat], '#d': ds }], 8000);
  const kunci = kunciAcara(kode);
  const bagian: (Uint8Array | null)[] = ds.map((d) => {
    const ev = evs.find((e) => e.tags.some((t) => t[0] === 'd' && t[1] === d));
    return ev ? bukaBytes(ev.content, kunci) : null;
  });
  if (bagian.some((b) => !b)) return null;
  const total = bagian.reduce((s, b) => s + b!.length, 0);
  const gabung = new Uint8Array(total);
  let o = 0;
  for (const b of bagian) {
    gabung.set(b!, o);
    o += b!.length;
  }
  const uri = 'data:image/jpeg;base64,' + base64.encode(gabung);
  cacheFoto.set(kunciCache, uri);
  return uri;
}

export const api = {
  async buat(b: InputAcara, kemajuan?: (pesan: string) => void) {
    const zona = -new Date().getTimezoneOffset();
    const judul = bersih(b.judul, 80);
    const nama = bersih(b.nama, 40);
    if (!judul) throw new GalatApi('Nama acara wajib diisi.', 400);
    if (!nama) throw new GalatApi('Namamu wajib diisi.', 400);
    if (!validTanggal(b.tanggal_mulai) || !validTanggal(b.tanggal_selesai)) throw new GalatApi('Tanggal tidak valid.', 400);
    const rentang = selisihHari(b.tanggal_mulai, b.tanggal_selesai);
    if (rentang < 0 || rentang >= MAKS_HARI) throw new GalatApi(`Rentang tanggal 1–${MAKS_HARI} hari.`, 400);
    if (selisihHari(hariIni(zona), b.tanggal_mulai) < -1) throw new GalatApi('Tanggal mulai sudah lewat.', 400);
    if (![60, 120, 180, 240].includes(b.durasi_menit)) throw new GalatApi('Durasi harus 1–4 jam.', 400);
    if (!Number.isInteger(b.menit_mulai) || b.menit_mulai < 0 || b.menit_mulai > 59) throw new GalatApi('Menit tidak valid.', 400);
    if ((b.foto?.length ?? 0) > 4) throw new GalatApi('Maksimal 4 foto.', 400);
    if (
      !Number.isInteger(b.jam_mulai) ||
      !Number.isInteger(b.jam_selesai) ||
      b.jam_mulai < 0 ||
      b.jam_selesai * 60 + b.menit_mulai > 24 * 60 ||
      b.jam_selesai - b.jam_mulai < durasiJam(b.durasi_menit)
    )
      throw new GalatApi('Rentang jam tidak valid.', 400);

    // Pastikan kode belum dipakai acara lain.
    let kode = kodeBaru();
    for (let i = 0; i < 3; i++) {
      const ada = await ambil([{ kinds: [KIND], '#d': [tagAcara(kode)], limit: 1 }], 2500);
      if (ada.length === 0) break;
      kode = kodeBaru();
    }
    const sk = generateSecretKey();
    const pk = getPublicKey(sk);
    const now = new Date().toISOString();
    const acara: IsiAcara = {
      v: 1,
      judul,
      lokasi: bersih(b.lokasi, 120),
      tanggal_mulai: b.tanggal_mulai,
      tanggal_selesai: b.tanggal_selesai,
      durasi_menit: b.durasi_menit,
      jam_mulai: b.jam_mulai,
      jam_selesai: b.jam_selesai,
      menit_mulai: b.menit_mulai,
      zona_menit: zona,
      status: 'pemilihan',
      waktu_final: null,
      pembuat_nama: nama,
      dibuat_pada: now,
      diingatkan_pada: null,
    };
    const hex = bytesToHex(sk);
    await simpanIkatan(kode, { kelola: hex, akses: hex, pid: pk });
    if (b.foto?.length) {
      const foto: FotoAcara[] = [];
      for (const [i, f] of b.foto.entries()) {
        kemajuan?.(`Mengunggah foto ${i + 1}/${b.foto.length}…`);
        foto.push(await unggahFoto(kode, sk, f, kedaluwarsa(acara)));
      }
      acara.foto = foto;
    }
    kemajuan?.('Menyimpan acara…');
    await terbitAcara(kode, sk, acara);
    await terbitPeserta(kode, sk, { v: 1, nama, status_hadir: null, slot: '', sumber, dibuat_pada: now }, acara);
    return { kode, kode_pengelola: hex, kode_akses: hex, peserta_id: pk };
  },

  async ringkas(kodeList: string[]): Promise<{ acara: RingkasanAcara[] }> {
    const kode = [...new Set(kodeList.map(normalKode).filter(validKode))].slice(0, 40);
    const semua = await muatBanyak(kode);
    const batasBaru = new Date(Date.now() - BARU_MS).toISOString();
    const acara: RingkasanAcara[] = [];
    for (const [kd, k] of semua) {
      const ps = [...k.peserta.entries()];
      const baru = ps
        .filter(([pk, p]) => pk !== k.pembuat && p.dibuat_pada > batasBaru)
        .sort((x, y) => (x[1].dibuat_pada < y[1].dibuat_pada ? 1 : -1))[0];
      acara.push({
        kode: kd,
        judul: k.acara.judul,
        lokasi: k.acara.lokasi,
        tanggal_mulai: k.acara.tanggal_mulai,
        tanggal_selesai: k.acara.tanggal_selesai,
        status: statusAcara(k.acara),
        waktu_final: k.acara.waktu_final,
        durasi_menit: k.acara.durasi_menit,
        menit_mulai: k.acara.menit_mulai ?? 0,
        total: ps.length,
        terisi: ps.filter(([, p]) => p.status_hadir !== null).length,
        datang: ps.filter(([, p]) => p.status_hadir === 'datang').length,
        baru_gabung: baru?.[1].nama ?? null,
      });
    }
    return { acara };
  },

  async detail(kode: string, _ikatan: Ikatan | null): Promise<DetailAcara> {
    const { k, ikatan } = await muat(kode);
    return keDetail(k, ikatan);
  },

  async gabung(kodeMentah: string, namaMentah: string) {
    const { k } = await muat(kodeMentah);
    if (statusAcara(k.acara) === 'selesai') throw new GalatApi('Acara ini sudah selesai.', 410);
    if (k.peserta.size >= MAKS_PESERTA) throw new GalatApi('Acara ini sudah penuh.', 409);
    const nama = bersih(namaMentah, 40);
    if (!nama) throw new GalatApi('Namamu wajib diisi.', 400);
    const sk = generateSecretKey();
    const pk = getPublicKey(sk);
    await simpanIkatan(k.kode, { akses: bytesToHex(sk), pid: pk });
    await terbitPeserta(k.kode, sk, { v: 1, nama, status_hadir: null, slot: '', sumber, dibuat_pada: new Date().toISOString() }, k.acara);
    return { kode_akses: bytesToHex(sk), peserta_id: pk };
  },

  async simpan(kodeMentah: string, _ik: Ikatan, b: { slot?: string[]; status_hadir?: StatusHadir; nama?: string }): Promise<DetailAcara> {
    const { k, ikatan } = await muat(kodeMentah);
    if (!ikatan?.akses || !ikatan.pid) throw new GalatApi('Kamu belum bergabung di acara ini.', 403);
    const status = statusAcara(k.acara);
    if (status === 'selesai') throw new GalatApi('Acara ini sudah selesai.', 410);
    if (b.status_hadir !== undefined && !STATUS_HADIR.includes(b.status_hadir)) throw new GalatApi('Status hadir tidak valid.', 400);
    const lama: IsiPeserta = k.peserta.get(ikatan.pid) ?? {
      v: 1,
      nama: bersih(b.nama, 40) || 'Tanpa nama',
      status_hadir: null,
      slot: '',
      sumber,
      dibuat_pada: new Date().toISOString(),
    };
    const baru: IsiPeserta = { ...lama, sumber: lama.sumber === 'app' || sumber === 'app' ? 'app' : 'browser' };
    if (b.slot !== undefined) {
      if (status !== 'pemilihan') throw new GalatApi('Waktu sudah dikunci, jam kosong tidak bisa diubah lagi.', 409);
      baru.slot = keBitmask(daftarSlot(k.acara), b.slot);
      if (!b.status_hadir && lama.status_hadir === null) baru.status_hadir = 'datang';
    }
    if (b.status_hadir) baru.status_hadir = b.status_hadir;
    if (b.nama !== undefined) {
      const n = bersih(b.nama, 40);
      if (!n) throw new GalatApi('Nama tidak boleh kosong.', 400);
      baru.nama = n;
    }
    await terbitPeserta(k.kode, hexToBytes(ikatan.akses), baru, k.acara);
    k.peserta.set(ikatan.pid, baru);
    return keDetail(k, ikatan);
  },

  async kunci(kodeMentah: string, _ik: Ikatan, mulai: string) {
    const { k, ikatan } = await muat(kodeMentah);
    const sk = wajibPengelola(k, ikatan, 'Hanya pembuat acara yang bisa mengunci waktu.');
    if (k.acara.status !== 'pemilihan') throw new GalatApi('Waktu acara sudah dikunci.', 409);
    if (!jendelaValid(k.acara, mulai)) throw new GalatApi('Jam yang dipilih di luar rentang acara.', 400);
    k.acara = { ...k.acara, status: 'terkunci', waktu_final: mulai };
    await terbitAcara(k.kode, sk, k.acara);
    return { ...keDetail(k, await ambilIkatan(k.kode)), dikabari: k.peserta.size };
  },

  async buka(kodeMentah: string, _ik: Ikatan) {
    const { k, ikatan } = await muat(kodeMentah);
    const sk = wajibPengelola(k, ikatan, 'Hanya pembuat acara yang bisa membuka kunci.');
    if (k.acara.status !== 'terkunci') throw new GalatApi('Acara tidak sedang terkunci.', 409);
    k.acara = { ...k.acara, status: 'pemilihan', waktu_final: null };
    await terbitAcara(k.kode, sk, k.acara);
    return keDetail(k, await ambilIkatan(k.kode));
  },

  async ingatkan(kodeMentah: string, _ik: Ikatan) {
    const { k, ikatan } = await muat(kodeMentah);
    const sk = wajibPengelola(k, ikatan, 'Hanya pembuat acara yang bisa mengingatkan.');
    if (k.acara.diingatkan_pada) throw new GalatApi('Peserta yang belum isi sudah pernah diingatkan.', 409);
    k.acara = { ...k.acara, diingatkan_pada: new Date().toISOString() };
    await terbitAcara(k.kode, sk, k.acara);
    const belum = [...k.peserta.values()].filter((p) => p.status_hadir === null);
    return { belum: belum.map((p) => p.nama), push_terkirim: belum.filter((p) => p.sumber === 'app').length };
  },
};
