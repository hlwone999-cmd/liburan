import { describe, expect, it } from 'vitest';
import {
  cariJamTerbaik,
  daftarSlot,
  jendelaValid,
  labelJam,
  labelRentang,
  slotKeUtc,
  tanggalMerah,
  validTanggal,
} from '../src';

const acara = { tanggal_mulai: '2026-12-19', tanggal_selesai: '2026-12-25', jam_mulai: 13, jam_selesai: 23, durasi_menit: 180 };

describe('slot', () => {
  it('membuat satu slot per jam per hari', () => {
    const s = daftarSlot(acara);
    expect(s).toHaveLength(7 * 10);
    expect(s[0]).toBe('2026-12-19T13');
    expect(s.at(-1)).toBe('2026-12-25T22');
  });
  it('mengubah waktu lokal WIB ke UTC', () => {
    expect(slotKeUtc('2026-12-19T19', 420)).toBe('2026-12-19T12:00:00.000Z');
    expect(slotKeUtc('2026-12-19T03', 420)).toBe('2026-12-18T20:00:00.000Z');
  });
  it('memvalidasi jendela durasi', () => {
    expect(jendelaValid(acara, '2026-12-19T20')).toBe(true);
    expect(jendelaValid(acara, '2026-12-19T21')).toBe(false);
    expect(jendelaValid(acara, '2026-12-26T13')).toBe(false);
    expect(jendelaValid(acara, 'x')).toBe(false);
  });
});

describe('jam terbaik', () => {
  it('memilih jendela dengan minimum peserta tertinggi', () => {
    const h: Record<string, number> = {
      '2026-12-19T19': 3, '2026-12-19T20': 3, '2026-12-19T21': 3, '2026-12-19T22': 2,
      '2026-12-25T19': 2, '2026-12-25T20': 2, '2026-12-25T21': 2,
      '2026-12-20T13': 3, '2026-12-20T14': 1, '2026-12-20T15': 3,
    };
    const r = cariJamTerbaik(acara, h, 3);
    expect(r[0]).toMatchObject({ mulai: '2026-12-19T19', bisa: 3 });
    expect(r[1].tanggal).toBe('2026-12-25');
    expect(r.find((x) => x.tanggal === '2026-12-20')?.bisa).toBe(1);
  });
  it('kosong bila belum ada yang mengisi', () => {
    expect(cariJamTerbaik(acara, {}, 0)).toEqual([]);
  });
});

describe('format', () => {
  it('label Indonesia', () => {
    expect(labelRentang('2026-12-19', '2026-12-25')).toBe('Sab 19 – Jum 25 Des');
    expect(labelRentang('2026-12-28', '2027-01-03')).toBe('Sen 28 Des – Min 3 Jan');
    expect(labelJam('2026-12-19T19', 180)).toBe('19.00–22.00');
    expect(tanggalMerah('2026-12-25')).toBe(true);
    expect(tanggalMerah('2026-12-20')).toBe(true);
    expect(tanggalMerah('2026-12-21')).toBe(false);
    expect(validTanggal('2026-02-30')).toBe(false);
  });
});

describe('menit mulai', () => {
  it('label & UTC dengan menit', async () => {
    const { jamLabel, labelJam, slotKeUtc, namaZona } = await import('../src');
    expect(jamLabel(11, 30)).toBe('11.30');
    expect(jamLabel(23, 45)).toBe('23.45');
    expect(labelJam('2026-12-19T11', 120, 30)).toBe('11.30–13.30');
    expect(slotKeUtc('2026-12-19T11', 420, 30)).toBe('2026-12-19T04:30:00.000Z');
    expect(namaZona(420)).toBe('WIB');
    expect(namaZona(480)).toBe('WITA');
    expect(namaZona(540)).toBe('WIT');
  });
});
