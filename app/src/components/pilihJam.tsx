import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { namaZona } from '@shared';
import { F, W } from '@/lib/tema';
import { T } from './ui';

const pad = (n: number) => String(n).padStart(2, '0');
/** Menit-sejak-tengah-malam → "11.30" (24.00 untuk tengah malam di akhir hari). */
export const fmtJam = (total: number) => `${pad(Math.floor(total / 60))}.${pad(total % 60)}`;

/** "1130", "11.30", "11:30", "9", "9.5" → menit sejak 00.00; null bila tidak valid. */
export function bacaJam(teks: string): number | null {
  const t = teks.trim().replace(/\s/g, '');
  let m = t.match(/^(\d{1,2})[.:,](\d{1,2})$/);
  if (!m) m = t.match(/^(\d{1,2})(\d{2})$/);
  if (!m) {
    const j = t.match(/^(\d{1,2})$/);
    if (j) m = [t, j[1], '0'];
  }
  if (!m) return null;
  const jam = Number(m[1]);
  const menit = Number(m[2].length === 1 ? m[2] + '0' : m[2]);
  if (jam > 24 || menit > 59 || (jam === 24 && menit > 0)) return null;
  return jam * 60 + menit;
}

export interface RentangJam {
  jamMulai: number;
  menit: number;
  jamSelesai: number;
}

/** Ubah jam mulai & selesai (menit) menjadi slot per 1 jam. Null + pesan bila tidak valid. */
export function keRentang(mulai: number | null, selesai: number | null, durasiJam: number): { r: RentangJam | null; galat: string | null } {
  if (mulai === null) return { r: null, galat: 'Jam mulai tidak valid. Contoh: 11.30' };
  if (selesai === null) return { r: null, galat: 'Jam selesai tidak valid. Contoh: 21.30' };
  if (selesai <= mulai) return { r: null, galat: 'Jam selesai harus setelah jam mulai (di hari yang sama).' };
  const slot = Math.floor((selesai - mulai) / 60);
  if (slot < durasiJam) return { r: null, galat: `Rentang jam minimal ${durasiJam} jam, sesuai lama kumpul.` };
  const jamMulai = Math.floor(mulai / 60);
  return { r: { jamMulai, menit: mulai % 60, jamSelesai: jamMulai + slot }, galat: null };
}

function Kolom({ judul, nilai, ubah, zona, salah }: { judul: string; nilai: string; ubah: (t: string) => void; zona: string; salah: boolean }) {
  const [fokus, setFokus] = useState(false);
  return (
    <View style={{ flex: 1, borderWidth: 1.5, borderColor: salah ? W.merah : fokus ? W.ungu : W.garis, borderRadius: 14, paddingTop: 8, paddingHorizontal: 14, paddingBottom: 4 }}>
      <T style={{ fontFamily: F.teks7, fontSize: 11, color: W.redup }}>{judul}</T>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
        <TextInput
          accessibilityLabel={`Jam ${judul.toLowerCase()}, contoh 11.30`}
          value={nilai}
          onChangeText={(t) => ubah(t.replace(/[^0-9.:]/g, '').slice(0, 5))}
          onFocus={() => setFokus(true)}
          onBlur={() => {
            setFokus(false);
            const v = bacaJam(nilai);
            if (v !== null) ubah(fmtJam(v));
          }}
          keyboardType="numbers-and-punctuation"
          inputMode="decimal"
          placeholder="11.30"
          placeholderTextColor="#A9A8C2"
          maxLength={5}
          style={{ flex: 1, minWidth: 0, fontFamily: F.ramping9, fontSize: 28, color: W.tinta, paddingVertical: 2 }}
        />
        <T style={{ fontFamily: F.teks7, fontSize: 12, color: W.redup }}>{zona}</T>
      </View>
    </View>
  );
}

/** Jam mulai & selesai diketik bebas oleh pembuat acara, mis. 11.45 – 21.15 WIB. */
export function InputJam({
  mulai,
  selesai,
  ubahMulai,
  ubahSelesai,
  durasiJam,
  zonaMenit,
}: {
  mulai: string;
  selesai: string;
  ubahMulai: (t: string) => void;
  ubahSelesai: (t: string) => void;
  durasiJam: number;
  zonaMenit: number;
}) {
  const zona = namaZona(zonaMenit);
  const m = bacaJam(mulai);
  const s = bacaJam(selesai);
  const { r, galat } = keRentang(m, s, durasiJam);
  const akhirSlot = r ? r.jamSelesai * 60 + r.menit : null;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Kolom judul="Mulai" nilai={mulai} ubah={ubahMulai} zona={zona} salah={m === null && mulai.length > 0} />
        <Kolom judul="Sampai" nilai={selesai} ubah={ubahSelesai} zona={zona} salah={s === null && selesai.length > 0} />
      </View>
      {r ? (
        <T style={{ fontSize: 12, color: W.redup, lineHeight: 17 }}>
          Teman menandai jam kosong per 1 jam: {fmtJam(r.jamMulai * 60 + r.menit)}–{fmtJam(akhirSlot!)} {zona}
          {akhirSlot !== s ? ` (sisa ${s! - akhirSlot!} menit terakhir tidak dipakai)` : ''}.
        </T>
      ) : (
        <T accessibilityLiveRegion="polite" style={{ fontSize: 12, color: W.pinkTinta, lineHeight: 17 }}>
          {galat}
        </T>
      )}
    </View>
  );
}
