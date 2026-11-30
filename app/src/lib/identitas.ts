import { baca, hapus, tulis } from './simpan';
import type { IsiAcara, IsiPeserta } from './api';

/** Kunci rahasia yang dipegang perangkat ini untuk satu acara. */
export interface Ikatan {
  kode: string;
  akses?: string;
  kelola?: string;
  pid?: string;
  /** Cadangan lokal data acara (pembuat) & data diri, untuk menerbitkan ulang bila relay kehilangan data. */
  cacheAcara?: IsiAcara;
  cacheAcaraT?: number;
  cacheSaya?: IsiPeserta;
  cacheSayaT?: number;
  ditambah: number;
}

const INDEKS = 'jadiin_indeks';
const k = (kode: string) => 'jadiin_ev_' + kode;

async function indeks(): Promise<string[]> {
  try {
    const v = JSON.parse((await baca(INDEKS)) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export async function ambilIkatan(kode: string): Promise<Ikatan | null> {
  try {
    const v = await baca(k(kode));
    return v ? (JSON.parse(v) as Ikatan) : null;
  } catch {
    return null;
  }
}

export async function simpanIkatan(kode: string, tambahan: Partial<Ikatan>): Promise<Ikatan> {
  const lama = (await ambilIkatan(kode)) || { kode, ditambah: Date.now() };
  const baru: Ikatan = { ...lama, ...tambahan, kode };
  await tulis(k(kode), JSON.stringify(baru));
  const daftar = await indeks();
  if (!daftar.includes(kode)) await tulis(INDEKS, JSON.stringify([kode, ...daftar].slice(0, 60)));
  return baru;
}

export async function semuaIkatan(): Promise<Ikatan[]> {
  const out: Ikatan[] = [];
  for (const kode of await indeks()) {
    const i = await ambilIkatan(kode);
    if (i) out.push(i);
  }
  return out;
}

export async function lupakan(kode: string) {
  await hapus(k(kode));
  await tulis(INDEKS, JSON.stringify((await indeks()).filter((x) => x !== kode)));
}

export const ambilNama = async () => (await baca('jadiin_nama')) || '';
export const simpanNama = (nama: string) => tulis('jadiin_nama', nama.trim());

export const ambilPenanda = async (nama: string) => (await baca('jadiin_f_' + nama)) === '1';
export const pasangPenanda = (nama: string) => tulis('jadiin_f_' + nama, '1');
