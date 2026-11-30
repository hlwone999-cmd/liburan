import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  BULAN_PANJANG,
  HARI_SINGKAT,
  hariKe,
  namaBulan,
  selisihHari,
  tambahHari,
  tanggalMerah,
  tglAngka,
} from '@shared';
import { F, W } from '@/lib/tema';
import { Ikon, T } from './ui';

const KOLOM = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const awalBulan = (t: string) => t.slice(0, 8) + '01';
function geserBulan(b: string, n: number): string {
  let y = Number(b.slice(0, 4));
  let m = Number(b.slice(5, 7)) - 1 + n;
  y += Math.floor(m / 12);
  m = ((m % 12) + 12) % 12;
  return `${y}-${String(m + 1).padStart(2, '0')}-01`;
}

function TombolPanah({ arah, mati, onPress }: { arah: 'kembali' | 'lanjut'; mati: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={arah === 'kembali' ? 'Bulan sebelumnya' : 'Bulan berikutnya'}
      accessibilityState={{ disabled: mati }}
      disabled={mati}
      onPress={onPress}
      hitSlop={6}
      style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: W.latar, alignItems: 'center', justifyContent: 'center', opacity: mati ? 0.35 : 1 }}
    >
      <Ikon nama={arah} ukuran={16} tebal={2.6} />
    </Pressable>
  );
}

/**
 * Kalender bulanan biasa untuk memilih rentang tanggal:
 * ketuk tanggal mulai, lalu tanggal akhir (maks. `maksHari` hari).
 */
export function KalenderRentang({
  hariIni,
  mulai,
  selesai,
  ubah,
  maksHari,
}: {
  hariIni: string;
  mulai: string;
  selesai: string;
  ubah: (mulai: string, selesai: string) => void;
  maksHari: number;
}) {
  const [bulan, setBulan] = useState(awalBulan(mulai));
  const [memilihAkhir, setMemilihAkhir] = useState(false);
  const bulanMin = awalBulan(hariIni);
  const bulanMaks = geserBulan(bulanMin, 11);

  const sel = useMemo(() => {
    const geser = (hariKe(bulan) + 6) % 7; // Senin = kolom pertama
    const awal = tambahHari(bulan, -geser);
    const out: string[] = [];
    for (let i = 0; i < 42; i++) out.push(tambahHari(awal, i));
    // Buang baris terakhir bila seluruhnya di bulan berikutnya.
    while (out.length > 35 && out.slice(-7).every((t) => t.slice(0, 7) !== bulan.slice(0, 7))) out.splice(-7);
    return out;
  }, [bulan]);

  const ketuk = (t: string) => {
    if (!memilihAkhir || t < mulai || selisihHari(mulai, t) >= maksHari) {
      ubah(t, t);
      setMemilihAkhir(true);
    } else {
      ubah(mulai, t);
      setMemilihAkhir(false);
    }
  };

  const jumlah = selisihHari(mulai, selesai) + 1;
  const ringkas =
    mulai === selesai
      ? `${HARI_SINGKAT[hariKe(mulai)]}, ${tglAngka(mulai)} ${namaBulan(mulai)}`
      : `${HARI_SINGKAT[hariKe(mulai)]} ${tglAngka(mulai)} ${namaBulan(mulai)} – ${HARI_SINGKAT[hariKe(selesai)]} ${tglAngka(selesai)} ${namaBulan(selesai)}`;

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <TombolPanah arah="kembali" mati={bulan <= bulanMin} onPress={() => setBulan(geserBulan(bulan, -1))} />
        <T accessibilityRole="header" style={{ fontFamily: F.lebar8, fontSize: 16 }}>
          {BULAN_PANJANG[Number(bulan.slice(5, 7)) - 1]} {bulan.slice(0, 4)}
        </T>
        <TombolPanah arah="lanjut" mati={bulan >= bulanMaks} onPress={() => setBulan(geserBulan(bulan, 1))} />
      </View>

      <View style={{ flexDirection: 'row' }}>
        {KOLOM.map((k, i) => (
          <T key={k} style={{ flex: 1, textAlign: 'center', fontFamily: F.teks8, fontSize: 11, color: i === 6 ? W.merah : W.redup }}>
            {k}
          </T>
        ))}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 2 }}>
        {sel.map((t) => {
          const bulanIni = t.slice(0, 7) === bulan.slice(0, 7);
          if (!bulanIni) return <View key={t} style={{ width: `${100 / 7}%`, height: 42 }} />;
          const lewat = t < hariIni;
          const ujung = t === mulai || t === selesai;
          const dalam = t > mulai && t < selesai;
          const pita = mulai !== selesai && (dalam || ujung);
          const merah = tanggalMerah(t);
          const hariIniKah = t === hariIni;
          return (
            <Pressable
              key={t}
              disabled={lewat}
              onPress={() => ketuk(t)}
              accessibilityRole="button"
              accessibilityState={{ selected: ujung || dalam, disabled: lewat }}
              accessibilityLabel={`${HARI_SINGKAT[hariKe(t)]} ${tglAngka(t)} ${namaBulan(t, true)}${hariIniKah ? ', hari ini' : ''}`}
              style={{ width: `${100 / 7}%`, height: 42, alignItems: 'center', justifyContent: 'center' }}
            >
              {pita ? (
                <View
                  style={{
                    position: 'absolute',
                    top: 3,
                    bottom: 3,
                    left: t === mulai ? '50%' : 0,
                    right: t === selesai ? '50%' : 0,
                    backgroundColor: W.lila,
                  }}
                />
              ) : null}
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: ujung ? W.ungu : 'transparent',
                  borderWidth: hariIniKah && !ujung ? 1.5 : 0,
                  borderColor: W.ungu,
                }}
              >
                <T
                  style={{
                    fontFamily: ujung ? F.teks8 : F.teks7,
                    fontSize: 15,
                    opacity: lewat ? 0.3 : 1,
                    color: ujung ? W.putih : dalam ? W.ungu : merah ? W.merah : W.tinta,
                  }}
                >
                  {tglAngka(t)}
                </T>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: W.latar, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, gap: 8 }}>
        <T style={{ fontFamily: F.teks7, fontSize: 13, flexShrink: 1 }}>{ringkas}</T>
        <T style={{ fontFamily: F.teks8, fontSize: 12, color: W.ungu }}>{memilihAkhir ? 'Ketuk tanggal akhir' : `${jumlah} hari`}</T>
      </View>
    </View>
  );
}
