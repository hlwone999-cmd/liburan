import { Platform } from 'react-native';
import type { DetailAcara, RingkasanAcara, StatusHadir } from '@shared';
import { API_URL } from './konfig';
import type { Ikatan } from './identitas';

export class GalatApi extends Error {
  constructor(
    pesan: string,
    public status: number,
  ) {
    super(pesan);
  }
}

async function minta<T>(jalur: string, opsi: { method?: string; body?: unknown; ikatan?: Ikatan | null } = {}): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opsi.ikatan?.akses) headers['x-akses'] = opsi.ikatan.akses;
  if (opsi.ikatan?.kelola) headers['x-kelola'] = opsi.ikatan.kelola;
  let res: Response;
  try {
    res = await fetch(API_URL + jalur, {
      method: opsi.method || 'GET',
      headers,
      body: opsi.body !== undefined ? JSON.stringify(opsi.body) : undefined,
    });
  } catch {
    throw new GalatApi('Tidak ada koneksi. Cek internetmu lalu coba lagi.', 0);
  }
  const json = (await res.json().catch(() => ({}))) as { galat?: string };
  if (!res.ok) throw new GalatApi(json.galat || 'Terjadi kesalahan (' + res.status + ').', res.status);
  return json as T;
}

export const sumber = Platform.OS === 'web' ? 'browser' : 'app';

export interface InputAcara {
  judul: string;
  nama: string;
  lokasi?: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  durasi_menit: number;
  jam_mulai: number;
  jam_selesai: number;
}

export const api = {
  buat: (b: InputAcara) =>
    minta<{ kode: string; kode_pengelola: string; kode_akses: string; peserta_id: string }>('/api/acara', {
      method: 'POST',
      body: { ...b, zona_menit: -new Date().getTimezoneOffset(), sumber },
    }),
  ringkas: (kode: string[]) => minta<{ acara: RingkasanAcara[] }>('/api/ringkas', { method: 'POST', body: { kode } }),
  detail: (kode: string, ikatan: Ikatan | null) => minta<DetailAcara>('/api/acara/' + kode, { ikatan }),
  gabung: (kode: string, nama: string) =>
    minta<{ kode_akses: string; peserta_id: string }>('/api/acara/' + kode + '/peserta', { method: 'POST', body: { nama, sumber } }),
  simpan: (kode: string, ikatan: Ikatan, b: { slot?: string[]; status_hadir?: StatusHadir; nama?: string }) =>
    minta<DetailAcara>('/api/acara/' + kode + '/saya', { method: 'PUT', body: b, ikatan }),
  kunci: (kode: string, ikatan: Ikatan, mulai: string) =>
    minta<DetailAcara & { dikabari: number }>('/api/acara/' + kode + '/kunci', { method: 'POST', body: { mulai }, ikatan }),
  buka: (kode: string, ikatan: Ikatan) => minta<DetailAcara>('/api/acara/' + kode + '/buka', { method: 'POST', ikatan }),
  ingatkan: (kode: string, ikatan: Ikatan) =>
    minta<{ belum: string[]; push_terkirim: number }>('/api/acara/' + kode + '/ingatkan', { method: 'POST', ikatan }),
  push: (kode: string, ikatan: Ikatan, token: string, platform: 'ios' | 'android') =>
    minta<{ ok: true }>('/api/acara/' + kode + '/push', { method: 'POST', body: { token, platform }, ikatan }),
};
