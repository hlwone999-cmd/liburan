import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BULAN_PENDEK,
  HARI_PENDEK,
  hariKe,
  labelJam,
  labelRentangAngka,
  namaBulan,
  normalKode,
  pecahSlot,
  tglAngka,
  validKode,
  type RingkasanAcara,
} from '@shared';
import { F, W, bayang } from '@/lib/tema';
import { api } from '@/lib/api';
import { ambilNama, semuaIkatan } from '@/lib/identitas';
import { aktifkanPengingat, pushDidukung, statusIzin } from '@/lib/notif';
import { Ikon, Lembar, T, Tombol } from '@/components/ui';

/** Hiasan kalender mini di kartu "Bikin acara" (jam-jam berurutan menyatu jadi stabilo). */
const MINI_ON: Record<number, 1> = { 3: 1, 10: 1, 17: 1, 6: 1, 13: 1, 0: 1, 7: 1, 11: 1, 18: 1 };

function KalenderMini() {
  return (
    <View aria-hidden style={{ flexDirection: 'row', flexWrap: 'wrap', backgroundColor: W.unguTua, borderRadius: 16, padding: 10, rowGap: 5 }}>
      {Array.from({ length: 21 }, (_, i) => {
        const s = !!MINI_ON[i];
        const atas = s && !!MINI_ON[i - 7];
        const bawah = s && !!MINI_ON[i + 7];
        return (
          <View key={i} style={{ width: `${100 / 7}%`, paddingHorizontal: 2.5 }}>
            <View
              style={{
                height: 12,
                marginTop: atas ? -5 : 0,
                backgroundColor: s ? W.stabilo : W.unguMini,
                borderTopLeftRadius: atas ? 0 : s ? 6 : 4,
                borderTopRightRadius: atas ? 0 : s ? 6 : 4,
                borderBottomLeftRadius: bawah ? 0 : s ? 6 : 4,
                borderBottomRightRadius: bawah ? 0 : s ? 6 : 4,
              }}
            />
          </View>
        );
      })}
    </View>
  );
}

function KotakTanggal({ a, kuning }: { a: RingkasanAcara; kuning?: boolean }) {
  let atas: string;
  let angka: string;
  if (a.waktu_final) {
    const { tanggal } = pecahSlot(a.waktu_final);
    atas = HARI_PENDEK[hariKe(tanggal)];
    angka = String(tglAngka(tanggal));
  } else {
    atas = namaBulan(a.tanggal_selesai).toUpperCase();
    angka = labelRentangAngka(a.tanggal_mulai, a.tanggal_selesai);
  }
  return (
    <View style={{ width: 58, height: 58, borderRadius: 16, backgroundColor: kuning ? W.stabilo : W.latar, alignItems: 'center', justifyContent: 'center' }}>
      <T style={{ fontFamily: F.teks8, fontSize: 10, letterSpacing: 1, color: kuning ? W.tinta : W.redup }}>{atas}</T>
      <T style={{ fontFamily: F.sempit9, fontSize: angka.length > 3 ? 22 : 30, lineHeight: angka.length > 3 ? 24 : 31 }}>{angka}</T>
    </View>
  );
}

function KartuAcara({ a }: { a: RingkasanAcara }) {
  const buka = () => router.push(`/a/${a.kode.toLowerCase()}`);
  if (a.status === 'selesai') {
    const t = a.waktu_final ? pecahSlot(a.waktu_final).tanggal : a.tanggal_selesai;
    return (
      <Pressable
        onPress={buka}
        accessibilityRole="button"
        style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: W.putus, borderRadius: 22, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', gap: 12, alignItems: 'center' }}
      >
        <T style={{ fontFamily: F.sempit9, fontSize: 22, width: 58, textAlign: 'center', color: W.redup }}>
          {tglAngka(t)} {BULAN_PENDEK[Number(t.slice(5, 7)) - 1].toUpperCase()}
        </T>
        <T numberOfLines={1} style={{ fontFamily: F.teks7, fontSize: 14, color: W.redup, flex: 1 }}>
          {a.judul} · selesai
        </T>
      </Pressable>
    );
  }
  if (a.status === 'terkunci' && a.waktu_final) {
    return (
      <Pressable
        onPress={buka}
        accessibilityRole="button"
        style={{ backgroundColor: W.putih, borderRadius: 22, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'center', boxShadow: bayang.kartu }}
      >
        <KotakTanggal a={a} kuning />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <T numberOfLines={2} style={{ fontFamily: F.teks8, fontSize: 15 }}>
            {a.judul}
          </T>
          <T numberOfLines={1} style={{ fontSize: 12, color: W.redup }}>
            {labelJam(a.waktu_final, a.durasi_menit, a.menit_mulai).split('–')[0]}
            {a.lokasi ? ' · ' + a.lokasi : ''} · {a.datang} datang
          </T>
        </View>
        <View accessibilityLabel="Terkunci">
          <Ikon nama="gembok" ukuran={18} warna={W.redup} />
        </View>
      </Pressable>
    );
  }
  const n = Math.max(a.total, 1);
  const kotak = Math.min(n, 12);
  const terisiKotak = Math.round((a.terisi / n) * kotak);
  return (
    <Pressable onPress={buka} accessibilityRole="button" style={{ backgroundColor: W.putih, borderRadius: 22, padding: 14, gap: 12, boxShadow: bayang.kartu }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <KotakTanggal a={a} />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <T numberOfLines={2} style={{ fontFamily: F.teks8, fontSize: 15, lineHeight: 19 }}>
            {a.judul}
          </T>
          <View style={{ alignSelf: 'flex-start', backgroundColor: W.lila, borderRadius: 8, paddingVertical: 3, paddingHorizontal: 8 }}>
            <T style={{ fontFamily: F.teks8, fontSize: 11, color: W.ungu }}>Memilih jam</T>
          </View>
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <View aria-hidden style={{ flexDirection: 'row', gap: 3 }}>
          {Array.from({ length: kotak }, (_, i) => (
            <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < terisiKotak ? W.ungu : W.garis }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <T style={{ fontFamily: F.teks7, fontSize: 12 }}>
            {a.terisi} dari {a.total} sudah isi
          </T>
          {a.baru_gabung ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: W.merah }} />
              <T numberOfLines={1} style={{ fontSize: 12, color: W.redup }}>
                {a.baru_gabung} baru gabung
              </T>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const URUT: Record<string, number> = { pemilihan: 0, terkunci: 1, selesai: 2 };

export default function Beranda() {
  const ins = useSafeAreaInsets();
  const [nama, setNama] = useState('');
  const [acara, setAcara] = useState<RingkasanAcara[] | null>(null);
  const [kode, setKode] = useState('');
  const [galatKode, setGalatKode] = useState<string | null>(null);
  const [segar, setSegar] = useState(false);
  const [lonceng, setLonceng] = useState(false);
  const [izin, setIzin] = useState<'diizinkan' | 'ditolak' | 'belum'>('belum');

  const muat = useCallback(async () => {
    setNama(await ambilNama());
    if (pushDidukung) setIzin(await statusIzin());
    const ikatan = await semuaIkatan();
    if (ikatan.length === 0) return setAcara([]);
    try {
      const r = await api.ringkas(ikatan.map((i) => i.kode));
      setAcara(r.acara.sort((x, y) => URUT[x.status] - URUT[y.status] || (x.tanggal_mulai < y.tanggal_mulai ? -1 : 1)));
    } catch {
      setAcara((a) => a ?? []);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      muat();
    }, [muat]),
  );

  const gabung = () => {
    const k = normalKode(kode);
    if (!validKode(k)) return setGalatKode('Kode terdiri dari 6 huruf/angka.');
    setGalatKode(null);
    router.push(`/a/${k.toLowerCase()}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#E7E8F4', alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 440, height: Math.max(ins.top, 12), backgroundColor: W.latar }} />
      <ScrollView
        style={{ width: '100%', maxWidth: 440, backgroundColor: W.latar }}
        contentContainerStyle={{ paddingTop: 14, paddingBottom: Math.max(ins.bottom, 16) + 20 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={segar}
            onRefresh={async () => {
              setSegar(true);
              await muat();
              setSegar(false);
            }}
          />
        }
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 }}>
          <View style={{ gap: 2 }}>
            <T style={{ fontFamily: F.teks6, fontSize: 13, color: W.redup }}>{nama ? `Halo, ${nama}` : 'Halo!'}</T>
            <View style={{ flexDirection: 'row' }}>
              <View>
                <View style={{ position: 'absolute', left: -2, right: -2, top: '52%', bottom: '8%', backgroundColor: W.stabilo }} />
                <T style={{ fontFamily: F.lebar9, fontSize: 28, lineHeight: 30, letterSpacing: -0.5 }}>jadi</T>
              </View>
              <T style={{ fontFamily: F.lebar9, fontSize: 28, lineHeight: 30, letterSpacing: -0.5 }}>in</T>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Pengingat"
            onPress={() => setLonceng(true)}
            style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: W.putih, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 1px 2px rgba(21,19,58,0.06), 0px 6px 18px rgba(21,19,58,0.08)' }}
          >
            <Ikon nama="lonceng" />
            {pushDidukung && izin !== 'diizinkan' ? (
              <View style={{ position: 'absolute', top: 11, right: 12, width: 8, height: 8, borderRadius: 4, backgroundColor: W.merah, borderWidth: 2, borderColor: W.putih }} />
            ) : null}
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Bikin acara"
          onPress={() => router.push('/buat')}
          style={({ pressed }) => ({
            marginTop: 20,
            marginHorizontal: 16,
            backgroundColor: W.ungu,
            borderRadius: 28,
            padding: 20,
            gap: 16,
            boxShadow: bayang.hero,
            transform: [{ scale: pressed ? 0.99 : 1 }],
          })}
        >
          <KalenderMini />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ gap: 6, flex: 1 }}>
              <T style={{ fontFamily: F.lebar8, fontSize: 27, lineHeight: 29, letterSpacing: -0.5, color: W.putih }}>Bikin acara</T>
              <T style={{ fontSize: 13.5, lineHeight: 19.5, color: W.lilaTeks, maxWidth: 220 }}>Satu tautan ke grup WA. Teman tinggal geser jam kosongnya.</T>
            </View>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: W.stabilo, alignItems: 'center', justifyContent: 'center' }}>
              <Ikon nama="tambah" ukuran={22} tebal={2.6} />
            </View>
          </View>
        </Pressable>

        <View style={{ marginTop: 12, marginHorizontal: 16, backgroundColor: W.putih, borderRadius: 20, paddingVertical: 8, paddingRight: 8, paddingLeft: 16, flexDirection: 'row', gap: 8, alignItems: 'center', boxShadow: '0px 1px 2px rgba(21,19,58,0.05)' }}>
          <T nativeID="labelKode" style={{ fontFamily: F.teks7, fontSize: 13, color: W.redup }}>
            Punya kode?
          </T>
          <TextInput
            aria-labelledby="labelKode"
            accessibilityLabel="Kode acara"
            value={kode}
            onChangeText={(t) => setKode(normalKode(t))}
            onSubmitEditing={gabung}
            placeholder="KOPI3K"
            placeholderTextColor="#A9A8C2"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={6}
            returnKeyType="go"
            style={{ flex: 1, minWidth: 0, height: 44, backgroundColor: W.latar, borderRadius: 12, paddingHorizontal: 12, fontFamily: F.mono6, fontSize: 15, letterSpacing: 3, color: W.tinta }}
          />
          <Tombol judul="Gabung" varian="gelap" tinggi={44} radius={12} ukuranTeks={14} onPress={gabung} />
        </View>
        {galatKode ? <T style={{ color: W.merah, fontSize: 12, marginTop: 6, marginHorizontal: 22, fontFamily: F.teks6 }}>{galatKode}</T> : null}

        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingTop: 24, paddingHorizontal: 20, paddingBottom: 10 }}>
          <T accessibilityRole="header" style={{ fontFamily: F.lebar8, fontSize: 17 }}>
            Acara saya
          </T>
          <T style={{ fontFamily: F.teks6, fontSize: 12, color: W.redup }}>{acara ? `${acara.length} acara` : ''}</T>
        </View>

        <View style={{ gap: 10, paddingHorizontal: 16 }}>
          {acara === null ? null : acara.length === 0 ? (
            <View style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: W.putus, borderRadius: 22, padding: 18, gap: 4 }}>
              <T style={{ fontFamily: F.teks8, fontSize: 14 }}>Belum ada acara.</T>
              <T style={{ fontSize: 13, color: W.redup, lineHeight: 19 }}>
                Acara yang kamu buat atau ikuti muncul di sini — lengkap dengan siapa yang sudah isi dan siapa yang baru gabung.
              </T>
            </View>
          ) : (
            acara.map((a) => <KartuAcara key={a.kode} a={a} />)
          )}
        </View>
      </ScrollView>

      <Lembar terlihat={lonceng} tutup={() => setLonceng(false)} label="Pengingat">
        <T style={{ fontFamily: F.lebar9, fontSize: 24, lineHeight: 26, letterSpacing: -0.5 }}>Pengingat acara</T>
        {pushDidukung ? (
          <>
            <T style={{ fontSize: 14, lineHeight: 21, color: W.redup }}>
              {izin === 'diizinkan'
                ? 'Pengingat aktif. Kamu dapat kabar H-1 dan 2 jam sebelum acara, plus saat waktu acara dikunci.'
                : 'Kami hanya mengirim: H-1 dan 2 jam sebelum acara, saat waktu dikunci, dan kabar ada yang baru mengisi di acaramu. Tidak ada promosi.'}
            </T>
            {izin === 'diizinkan' ? (
              <Tombol judul="Oke" varian="gelap" onPress={() => setLonceng(false)} />
            ) : izin === 'ditolak' ? (
              <T style={{ fontSize: 13, lineHeight: 19, color: W.pinkTinta }}>Izin notifikasi ditolak. Aktifkan lewat Pengaturan HP → Jadiin → Notifikasi.</T>
            ) : (
              <Tombol
                judul="Aktifkan pengingat"
                onPress={async () => {
                  await aktifkanPengingat();
                  setIzin(await statusIzin());
                }}
              />
            )}
          </>
        ) : (
          <T style={{ fontSize: 14, lineHeight: 21, color: W.redup }}>Pengingat otomatis hanya ada di aplikasi Jadiin untuk Android (gratis, unduh dari halaman tautan).</T>
        )}
      </Lembar>
    </View>
  );
}
