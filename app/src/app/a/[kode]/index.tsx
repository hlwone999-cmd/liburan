import React, { useEffect, useState } from 'react';
import { Linking, Platform, TextInput, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { labelJam, labelRentang, jamLabel, namaZona, pecahSlot, HARI_SINGKAT, hariKe, tglAngka, namaBulan } from '@shared';
import { F, W, diWeb } from '@/lib/tema';
import { api } from '@/lib/api';
import { ambilNama, simpanIkatan, simpanNama } from '@/lib/identitas';
import { useAcara } from '@/lib/useAcara';
import { daftarkanBilaDiizinkan } from '@/lib/notif';
import { tautanAplikasi, tautanToko } from '@/lib/konfig';
import { GaleriFoto } from '@/components/galeriFoto';
import { Avatar, Ikon, Layar, LayarGalat, Memuat, Pita, T, Tombol, TumpukanWajah } from '@/components/ui';

function LatarTitik() {
  return (
    <Svg width="100%" height="100%" style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <Pattern id="t" width={18} height={18} patternUnits="userSpaceOnUse">
          <Circle cx={9} cy={9} r={1.2} fill="rgba(255,255,255,0.13)" />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#t)" />
    </Svg>
  );
}

/** Pintu masuk tautan: peserta baru mengetik nama di sini (browser maupun aplikasi). */
export default function Gabung() {
  const ins = useSafeAreaInsets();
  const { kelola } = useLocalSearchParams<{ kelola?: string }>();
  const { kode, data, galat, memuat, muat } = useAcara();
  const [nama, setNama] = useState('');
  const [kirim, setKirim] = useState(false);
  const [galatKirim, setGalatKirim] = useState<string | null>(null);
  const [siapKelola, setSiapKelola] = useState(!kelola);

  useEffect(() => {
    ambilNama().then((n) => n && setNama((x) => x || n));
  }, []);

  // Mode tamu pembuat acara: tautan pengelola ?kelola=... disimpan di perangkat ini.
  useEffect(() => {
    if (!kelola || !kode) return;
    simpanIkatan(kode, { kelola: String(kelola) }).then(() => {
      if (Platform.OS === 'web') window.history.replaceState(null, '', '/a/' + kode.toLowerCase());
      setSiapKelola(true);
      muat();
    });
  }, [kelola, kode, muat]);

  if (memuat || !siapKelola) return <Memuat />;
  if (galat || !data) return <LayarGalat pesan={galat || 'Acara tidak ditemukan.'} ulang={muat} />;

  const a = data.acara;
  if (data.saya) {
    if (a.status !== 'pemilihan') return <Redirect href={`/a/${kode.toLowerCase()}/siapa`} />;
    return <Redirect href={`/a/${kode.toLowerCase()}/${data.saya.status_hadir ? 'hasil' : 'isi'}`} />;
  }
  if (data.pengelola) return <Redirect href={`/a/${kode.toLowerCase()}/hasil`} />;

  const selesai = a.status === 'selesai';
  const terkunci = a.status === 'terkunci' && a.waktu_final;
  const sudah = data.peserta.filter((p) => p.sudah_isi);
  const belum = data.peserta.length - sudah.length;

  const gabung = async () => {
    const n = nama.trim();
    if (!n) return setGalatKirim('Ketik namamu dulu ya.');
    setKirim(true);
    setGalatKirim(null);
    try {
      const r = await api.gabung(kode, n);
      await simpanNama(n);
      await simpanIkatan(kode, { akses: r.kode_akses, pid: r.peserta_id });
      daftarkanBilaDiizinkan(kode);
      router.replace(`/a/${kode.toLowerCase()}/${terkunci ? 'siapa' : 'isi'}`);
    } catch (e) {
      setGalatKirim((e as Error).message);
      setKirim(false);
    }
  };

  const fakta = [
    terkunci
      ? {
          k: 'Waktu acara (sudah dikunci)',
          v: (() => {
            const t = pecahSlot(a.waktu_final!).tanggal;
            return `${HARI_SINGKAT[hariKe(t)]} ${tglAngka(t)} ${namaBulan(t)} · ${labelJam(a.waktu_final!, a.durasi_menit, a.menit_mulai)} ${namaZona(a.zona_menit)}`;
          })(),
          ikon: 'kalender',
        }
      : { k: 'Pilih jam di', v: labelRentang(a.tanggal_mulai, a.tanggal_selesai), ikon: 'kalender' },
    { k: 'Lama kumpul', v: `${Math.round(a.durasi_menit / 60)} jam · antara ${jamLabel(a.jam_mulai, a.menit_mulai)}–${jamLabel(a.jam_selesai, a.menit_mulai)} ${namaZona(a.zona_menit)}`, ikon: 'jam' },
    ...(a.lokasi ? [{ k: 'Lokasi', v: a.lokasi, ikon: 'lokasi' }] : []),
  ];

  return (
    <Layar style={{ paddingTop: 0 }} gulir warnaAtas={W.ungu}>
      <View style={{ backgroundColor: W.ungu, paddingTop: 10, paddingHorizontal: 22, paddingBottom: 64, gap: 16, overflow: 'hidden' }}>
        <LatarTitik />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T style={{ fontFamily: F.lebar9, fontSize: 20, letterSpacing: -0.4, color: W.putih }}>jadiin</T>
          {diWeb ? (
            <View style={{ backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 20, paddingVertical: 6, paddingHorizontal: 10 }}>
              <T style={{ fontFamily: F.teks7, fontSize: 11, color: W.putih }}>Tanpa pasang aplikasi</T>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
          <Avatar nama={a.pembuat_nama} i={0} ukuran={26} />
          <T style={{ fontSize: 13, color: W.lilaTeks }}>{a.pembuat_nama} ngajak kamu ke</T>
        </View>
        <T accessibilityRole="header" style={{ fontFamily: F.agakLebar9, fontSize: 34, lineHeight: 35, letterSpacing: -1, color: W.putih }}>
          {a.judul}
        </T>
      </View>

      <View style={{ marginTop: -40, marginHorizontal: 16, backgroundColor: W.putih, borderRadius: 24, paddingVertical: 6, paddingHorizontal: 16, boxShadow: '0px 1px 2px rgba(21,19,58,0.06), 0px 14px 30px rgba(21,19,58,0.10)' }}>
        {fakta.map((f, i) => (
          <View key={f.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: i < fakta.length - 1 ? 1 : 0, borderColor: W.garis2 }}>
            <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: W.lila, alignItems: 'center', justifyContent: 'center' }}>
              <Ikon nama={f.ikon} ukuran={18} warna={W.ungu} />
            </View>
            <View style={{ gap: 1, flex: 1 }}>
              <T style={{ fontFamily: F.teks7, fontSize: 11, color: W.redup }}>{f.k}</T>
              <T style={{ fontFamily: F.teks7, fontSize: 14 }}>{f.v}</T>
            </View>
          </View>
        ))}
      </View>

      {a.foto?.length ? (
        <View style={{ paddingTop: 16 }}>
          <GaleriFoto kode={kode} pembuat={data.peserta.find((p) => p.pembuat)?.id} foto={a.foto} />
        </View>
      ) : null}

      {sudah.length > 0 ? (
        <View style={{ paddingTop: 16, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TumpukanWajah nama={sudah.map((p) => p.nama)} maks={4} />
          <T style={{ fontSize: 13, lineHeight: 17.5, flex: 1 }}>
            <T style={{ fontFamily: F.teks8, fontSize: 13 }}>{sudah.length} orang</T> sudah mengisi.{' '}
            {belum > 0 ? <T style={{ color: W.redup, fontSize: 13 }}>Tinggal kamu dan {belum} lainnya.</T> : <T style={{ color: W.redup, fontSize: 13 }}>Tinggal kamu.</T>}
          </T>
        </View>
      ) : null}

      {selesai ? (
        <View style={{ padding: 22 }}>
          <T style={{ fontFamily: F.teks7, fontSize: 15, color: W.redup }}>Acara ini sudah selesai. Sampai jumpa di acara berikutnya!</T>
        </View>
      ) : (
        <View style={{ paddingTop: 20, paddingHorizontal: 16, gap: 8 }}>
          <T nativeID="labelNama" style={{ fontFamily: F.teks8, fontSize: 12, color: W.redup, paddingLeft: 6 }}>
            Nama kamu
          </T>
          <TextInput
            aria-labelledby="labelNama"
            accessibilityLabel="Nama kamu"
            value={nama}
            onChangeText={setNama}
            onSubmitEditing={gabung}
            placeholder="Dimas"
            placeholderTextColor="#A9A8C2"
            maxLength={40}
            autoComplete="name"
            returnKeyType="go"
            style={{ height: 56, borderWidth: 1.5, borderColor: W.ungu, borderRadius: 18, backgroundColor: W.putih, paddingHorizontal: 16, fontFamily: F.teks7, fontSize: 17, color: W.tinta }}
          />
          <T style={{ fontSize: 12, color: W.redup, lineHeight: 17.5, paddingHorizontal: 6 }}>
            Tidak perlu akun. {diWeb ? 'Browser' : 'HP'} ini mengingatmu, jadi kamu bisa balik ke acara ini kapan saja.
          </T>
          <View style={{ marginTop: 6 }}>
            <Pita teks={galatKirim} />
            <Tombol judul={terkunci ? 'Gabung & pilih status' : 'Mulai pilih jam'} onPress={gabung} memuat={kirim} />
          </View>
        </View>
      )}

      <View style={{ flex: 1, minHeight: 24 }} />
      {diWeb && tautanToko() ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: Math.max(ins.bottom, 16) + 12, gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: W.putus }}>
            <T style={{ fontSize: 12.5, color: W.redup, lineHeight: 17.5, flex: 1 }}>Mau diingatkan H-1 dan 2 jam sebelum acara?</T>
            <T accessibilityRole="link" onPress={() => Linking.openURL(tautanToko()!)} style={{ fontFamily: F.teks8, fontSize: 13, color: W.ungu }}>
              Pasang aplikasi
            </T>
          </View>
          <T accessibilityRole="link" onPress={() => Linking.openURL(tautanAplikasi(kode))} style={{ textAlign: 'center', fontFamily: F.teks7, fontSize: 12.5, color: W.redup }}>
            Sudah pasang? Buka di aplikasi
          </T>
        </View>
      ) : null}
    </Layar>
  );
}

