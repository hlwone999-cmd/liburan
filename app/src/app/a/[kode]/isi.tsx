import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { daftarHari, kunciSlot, pecahSlot, type StatusHadir } from '@shared';
import { F, W, bayang, diWeb } from '@/lib/tema';
import { api } from '@/lib/api';
import { useAcara } from '@/lib/useAcara';
import { aktifkanPengingat, pushDidukung, statusIzin, sudahDitawari, tandaiDitawari } from '@/lib/notif';
import { tautanToko } from '@/lib/konfig';
import { GridTandai, PemilihMinggu, halamanHari } from '@/components/grid';
import { Ikon, Kepala, Layar, LayarGalat, Lembar, Memuat, Pita, Segmen, Stabilo, T, Tombol } from '@/components/ui';

const OPSI: { v: StatusHadir; label: string }[] = [
  { v: 'datang', label: 'Datang' },
  { v: 'mungkin', label: 'Mungkin' },
  { v: 'belum_bisa', label: 'Belum bisa' },
];

function Chip({ judul, ikon, onPress }: { judul: string; ikon?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ height: 38, paddingHorizontal: 13, borderRadius: 19, backgroundColor: W.putih, flexDirection: 'row', alignItems: 'center', gap: 6, boxShadow: bayang.kecil, opacity: pressed ? 0.8 : 1 })}
    >
      {ikon ? <Ikon nama={ikon} ukuran={14} tebal={2.4} /> : null}
      <T style={{ fontFamily: F.teks7, fontSize: 12.5 }}>{judul}</T>
    </Pressable>
  );
}

export default function Isi() {
  const { kode, data, ikatan, galat, memuat, muat } = useAcara();
  const [pilih, setPilih] = useState<Set<string> | null>(null);
  const [hadir, setHadir] = useState<StatusHadir>('datang');
  const [hal, setHal] = useState(0);
  const [tinggiArea, setTinggiArea] = useState(0);
  const [kirim, setKirim] = useState(false);
  const [galatKirim, setGalatKirim] = useState<string | null>(null);
  const [tawaran, setTawaran] = useState<'notif' | 'pasang' | null>(null);

  useEffect(() => {
    if (data?.saya && pilih === null) {
      setPilih(new Set(data.saya.slot));
      if (data.saya.status_hadir) setHadir(data.saya.status_hadir);
    }
  }, [data, pilih]);

  const hari = useMemo(() => (data ? daftarHari(data.acara.tanggal_mulai, data.acara.tanggal_selesai) : []), [data]);
  const halaman = useMemo(() => halamanHari(hari), [hari]);

  if (memuat && !data) return <Memuat />;
  if (galat && !data) return <LayarGalat pesan={galat} ulang={muat} />;
  if (!data) return <Memuat />;
  if (!data.saya || !ikatan?.akses) return <Redirect href={`/a/${kode.toLowerCase()}`} />;
  if (data.acara.status !== 'pemilihan') return <Redirect href={`/a/${kode.toLowerCase()}/siapa`} />;

  const a = data.acara;
  const sel = pilih ?? new Set<string>();
  const baris = a.jam_selesai - a.jam_mulai;
  const tinggiBaris = tinggiArea > 0 ? Math.max(16, Math.min(33, Math.floor((tinggiArea - 170) / baris))) : 30;
  const hariTampil = halaman[Math.min(hal, halaman.length - 1)] || [];

  const salinKemarin = () => {
    const ada = (t: string) => [...sel].some((k) => k.startsWith(t));
    for (let i = 1; i < hari.length; i++) {
      if (!ada(hari[i]) && ada(hari[i - 1])) {
        const baru = new Set(sel);
        for (const k of sel) {
          const p = pecahSlot(k);
          if (p.tanggal === hari[i - 1]) baru.add(kunciSlot(hari[i], p.jam));
        }
        setPilih(baru);
        const h = Math.floor(i / 7);
        if (h !== hal) setHal(h);
        return;
      }
    }
  };

  const lanjut = () => router.replace(`/a/${kode.toLowerCase()}/hasil`);

  const simpan = async () => {
    setKirim(true);
    setGalatKirim(null);
    try {
      await api.simpan(kode, ikatan, { slot: [...sel], status_hadir: hadir });
      if (diWeb) setTawaran('pasang');
      else if (pushDidukung && !(await sudahDitawari()) && (await statusIzin()) === 'belum') setTawaran('notif');
      else lanjut();
    } catch (e) {
      setGalatKirim((e as Error).message);
    } finally {
      setKirim(false);
    }
  };

  return (
    <Layar gulir={false}>
      <Kepala judul="Jam kosongmu" sub={a.judul} cadangan={`/a/${kode.toLowerCase()}/hasil`} />

      <View style={{ flexDirection: 'row', gap: 8, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 10, alignItems: 'center' }}>
        <Chip judul="Salin pola kemarin" ikon="salin" onPress={salinKemarin} />
        <Chip judul="Kosongkan" onPress={() => setPilih(new Set())} />
      </View>
      <PemilihMinggu halaman={halaman} aktif={hal} ubah={setHal} />

      <View style={{ flex: 1, minHeight: 0 }} onLayout={(e) => setTinggiArea(e.nativeEvent.layout.height)}>
        <View style={{ marginHorizontal: 12, backgroundColor: W.putih, borderRadius: 24, paddingTop: 12, paddingBottom: 12, paddingLeft: 6, paddingRight: 10, boxShadow: bayang.panel }}>
          <GridTandai hari={hariTampil} jamMulai={a.jam_mulai} jamSelesai={a.jam_selesai} menit={a.menit_mulai} terpilih={sel} ubah={setPilih} tinggiBaris={tinggiBaris} />
        </View>
        <View style={{ marginTop: 14, marginHorizontal: 16 }}>
          <T style={{ fontFamily: F.teks8, fontSize: 12, color: W.redup, paddingBottom: 8, paddingLeft: 4 }}>Kemungkinan datang</T>
          <Segmen opsi={OPSI} nilai={hadir} ubah={setHadir} gaya="ungu" />
        </View>

      </View>

      <View style={{ paddingTop: 12, paddingHorizontal: 16, paddingBottom: 24 }}>
        <Pita teks={galatKirim} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ minWidth: 64, paddingLeft: 4 }}>
            <Stabilo atas={0.5} bawah={0.05}>
              <T style={{ fontFamily: F.ramping9, fontSize: 34, lineHeight: 34 }}>{sel.size}</T>
            </Stabilo>
            <T style={{ fontFamily: F.teks6, fontSize: 11, color: W.redup }}>jam ditandai</T>
          </View>
          <Tombol judul="Simpan" onPress={simpan} memuat={kirim} style={{ flex: 1 }} />
        </View>
      </View>

      <Lembar terlihat={tawaran === 'notif'} tutup={() => (tandaiDitawari(), lanjut())} label="Aktifkan pengingat">
        <T style={{ fontFamily: F.lebar9, fontSize: 24, lineHeight: 26, letterSpacing: -0.5 }}>Mau diingatkan?</T>
        <T style={{ fontSize: 14, lineHeight: 21, color: W.redup, marginTop: -4 }}>
          Kami kabari saat waktu acara dikunci, lalu H-1 dan 2 jam sebelum acara. Hanya untuk acara yang kamu ikuti.
        </T>
        <Tombol
          judul="Ya, ingatkan aku"
          onPress={async () => {
            await aktifkanPengingat();
            lanjut();
          }}
        />
        <Tombol judul="Nanti saja" varian="teks" tinggi={36} ukuranTeks={14} onPress={() => (tandaiDitawari(), lanjut())} />
      </Lembar>

      <Lembar terlihat={tawaran === 'pasang'} tutup={lanjut} label="Pasang aplikasi">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <T style={{ fontFamily: F.lebar9, fontSize: 24, lineHeight: 26, letterSpacing: -0.5 }}>Tersimpan. </T>
          <Stabilo style={{ fontFamily: F.lebar9, fontSize: 24, lineHeight: 26, letterSpacing: -0.5 }}>Mantap.</Stabilo>
        </View>
        <T style={{ fontSize: 14, lineHeight: 21, color: W.redup, marginTop: -4 }}>
          Pasang aplikasi biar dapat pengingat H-1 dan 2 jam sebelum acara, plus kabar saat waktunya dikunci. Boleh dilewati — tautan ini tetap bisa kamu buka.
        </T>
        {tautanToko() ? <Tombol judul="Pasang aplikasi (Android)" onPress={() => Linking.openURL(tautanToko()!)} /> : null}
        <Tombol judul="Lihat jam terbaik" varian="teks" tinggi={36} ukuranTeks={14} onPress={lanjut} />
      </Lembar>
    </Layar>
  );
}
