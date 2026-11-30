import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { MENIT_PILIHAN, namaZona } from '@shared';
import { F, W } from '@/lib/tema';
import { Ikon, Label, Lembar, T, Tombol } from './ui';

const pad = (n: number) => String(n).padStart(2, '0');
/** Menit-sejak-tengah-malam → "11.30" (24.00 untuk tengah malam di akhir hari). */
export const fmtJam = (total: number) => `${pad(Math.floor(total / 60))}.${pad(total % 60)}`;

export interface RentangJam {
  jamMulai: number;
  menit: number;
  jamSelesai: number;
}

function Chip({ label, aktif, mati, onPress }: { label: string; aktif: boolean; mati?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: aktif, disabled: mati }}
      disabled={mati}
      onPress={onPress}
      style={{
        width: '15.4%',
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: aktif ? W.ungu : W.latar,
        opacity: mati ? 0.3 : 1,
      }}
    >
      <T style={{ fontFamily: F.mono6, fontSize: 14, color: aktif ? W.putih : W.tinta }}>{label}</T>
    </Pressable>
  );
}

function Kotak({ judul, nilai, zona, onPress }: { judul: string; nilai: string; zona: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${judul} jam ${nilai} ${zona}. Ketuk untuk mengubah.`}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        borderWidth: 1.5,
        borderColor: W.garis,
        borderRadius: 14,
        paddingVertical: 10,
        paddingHorizontal: 14,
        gap: 2,
        backgroundColor: pressed ? W.latar : W.putih,
      })}
    >
      <T style={{ fontFamily: F.teks7, fontSize: 11, color: W.redup }}>{judul}</T>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <T style={{ fontFamily: F.ramping9, fontSize: 26, lineHeight: 28 }}>
          {nilai} <T style={{ fontFamily: F.teks7, fontSize: 12, color: W.redup }}>{zona}</T>
        </T>
        <Ikon nama="jam" ukuran={16} warna={W.ungu} />
      </View>
    </Pressable>
  );
}

/** Pilih rentang jam harian yang ditawarkan, mis. 11.30–21.30 WIB (slot per 1 jam). */
export function PilihJam({
  nilai,
  ubah,
  durasiJam,
  zonaMenit,
}: {
  nilai: RentangJam;
  ubah: (v: RentangJam) => void;
  durasiJam: number;
  zonaMenit: number;
}) {
  const [buka, setBuka] = useState<'mulai' | 'sampai' | null>(null);
  const [draf, setDraf] = useState<{ jam: number; menit: number }>({ jam: nilai.jamMulai, menit: nilai.menit });
  const zona = namaZona(zonaMenit);
  const mulaiTotal = nilai.jamMulai * 60 + nilai.menit;
  const selesaiTotal = nilai.jamSelesai * 60 + nilai.menit;

  const simpanMulai = () => {
    const jamSelesai = Math.max(nilai.jamSelesai - nilai.jamMulai + draf.jam, draf.jam + durasiJam);
    // Jaga agar tidak melewati 24.00.
    const maks = Math.floor((24 * 60 - draf.menit) / 60);
    ubah({ jamMulai: draf.jam, menit: draf.menit, jamSelesai: Math.min(jamSelesai, maks) });
    setBuka(null);
  };

  // Pilihan jam selesai: kelipatan 1 jam dari jam mulai, minimal sepanjang durasi acara.
  const pilihanSelesai: number[] = [];
  for (let j = nilai.jamMulai + durasiJam; j * 60 + nilai.menit <= 24 * 60; j++) pilihanSelesai.push(j);

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Kotak
          judul="Mulai"
          nilai={fmtJam(mulaiTotal)}
          zona={zona}
          onPress={() => {
            setDraf({ jam: nilai.jamMulai, menit: nilai.menit });
            setBuka('mulai');
          }}
        />
        <Kotak judul="Sampai" nilai={fmtJam(selesaiTotal)} zona={zona} onPress={() => setBuka('sampai')} />
      </View>
      <T style={{ fontSize: 12, color: W.redup, lineHeight: 17 }}>
        Teman menandai jam kosong per 1 jam di antara {fmtJam(mulaiTotal)}–{fmtJam(selesaiTotal)} {zona}.
      </T>

      <Lembar terlihat={buka === 'mulai'} tutup={() => setBuka(null)} label="Pilih jam mulai">
        <T style={{ fontFamily: F.lebar9, fontSize: 22, letterSpacing: -0.4 }}>
          Mulai jam {fmtJam(draf.jam * 60 + draf.menit)} {zona}
        </T>
        <Label>Jam</Label>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {Array.from({ length: 24 }, (_, j) => (
            <Chip
              key={j}
              label={pad(j)}
              aktif={draf.jam === j}
              mati={j * 60 + draf.menit + durasiJam * 60 > 24 * 60}
              onPress={() => setDraf({ ...draf, jam: j })}
            />
          ))}
        </View>
        <Label>Menit</Label>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 6 }}>
          {MENIT_PILIHAN.map((m) => (
            <Chip
              key={m}
              label={pad(m)}
              aktif={draf.menit === m}
              mati={draf.jam * 60 + m + durasiJam * 60 > 24 * 60}
              onPress={() => setDraf({ ...draf, menit: m })}
            />
          ))}
        </View>
        <Tombol judul="Pakai jam ini" onPress={simpanMulai} />
      </Lembar>

      <Lembar terlihat={buka === 'sampai'} tutup={() => setBuka(null)} label="Pilih jam selesai">
        <T style={{ fontFamily: F.lebar9, fontSize: 22, letterSpacing: -0.4 }}>Sampai jam berapa?</T>
        <T style={{ fontSize: 13, color: W.redup, marginTop: -6 }}>
          Mulai {fmtJam(mulaiTotal)} {zona} · acara {durasiJam} jam
        </T>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {pilihanSelesai.map((j) => (
            <Pressable
              key={j}
              accessibilityRole="radio"
              accessibilityState={{ selected: j === nilai.jamSelesai }}
              onPress={() => {
                ubah({ ...nilai, jamSelesai: j });
                setBuka(null);
              }}
              style={{
                width: '23.5%',
                height: 44,
                borderRadius: 12,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: j === nilai.jamSelesai ? W.ungu : W.latar,
              }}
            >
              <T style={{ fontFamily: F.mono6, fontSize: 14, color: j === nilai.jamSelesai ? W.putih : W.tinta }}>{fmtJam(j * 60 + nilai.menit)}</T>
            </Pressable>
          ))}
        </View>
      </Lembar>
    </View>
  );
}
