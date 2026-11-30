import { ALFABET_KODE } from '../../shared/src';

const BASE62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export function acak(panjang: number, alfabet = BASE62): string {
  // Rejection sampling agar distribusi rata.
  const batas = 256 - (256 % alfabet.length);
  let out = '';
  while (out.length < panjang) {
    const buf = crypto.getRandomValues(new Uint8Array(panjang * 2));
    for (const b of buf) {
      if (b < batas) out += alfabet[b % alfabet.length];
      if (out.length === panjang) break;
    }
  }
  return out;
}

export const idBaru = () => acak(16);
export const kodeUndanganBaru = () => acak(6, ALFABET_KODE);
export const rahasiaBaru = () => acak(32);

export async function hash(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

export function bersihkanTeks(v: unknown, maks: number): string | null {
  if (typeof v !== 'string') return null;
  // Buang karakter kontrol, rapikan spasi.
  const s = v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  return s.slice(0, maks);
}

export const sekarangIso = () => new Date().toISOString();

export function tambahJamIso(iso: string, jam: number): string {
  return new Date(new Date(iso).getTime() + jam * 3600000).toISOString();
}
