import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { HARI_PENDEK, cariJamTerbaik, hariKe, labelJam, namaBulan, pecahSlot, tglAngka, type PesertaPublik, type StatusHadir } from '@shared';
import { F, W, bayang } from '@/lib/tema';
import { api } from '@/lib/api';
import { useAcara } from '@/lib/useAcara';
import { GaleriFoto } from '@/components/galeriFoto';
import { Avatar, Kepala, Layar, LayarGalat, Lembar, Memuat, Pita, Segmen, T, Tombol } from '@/components/ui';

interface Grup {
  judul: string;
  titik: string;
  orang: PesertaPublik[];
  putus?: boolean;
}

function Orang({ p, i }: { p: PesertaPublik; i: number }) {
  const tag = p.pembuat ? 'pembuat' : p.baru ? 'baru gabung' : '';
  return (
    <View style={{ height: 34, flexDirection: 'row', alignItems: 'center', gap: 7, paddingLeft: 3, paddingRight: 11, borderRadius: 17, backgroundColor: W.latar }}>
      <Avatar nama={p.nama} i={i} />
      <T style={{ fontFamily: F.teks7, fontSize: 13 }}>{p.nama}</T>
      {tag ? <T style={{ fontFamily: F.teks8, fontSize: 10.5, color: p.baru ? W.merah : W.ungu }}>{tag}</T> : null}
    </View>
  );
}

export default function Siapa() {
  const { kode, data, setData, ikatan, galat, memuat, muat } = useAcara({ segarkan: true });
  const [ubah, setUbah] = useState(false);
  const [status, setStatus] = useState<StatusHadir>('datang');
  const [kirim, setKirim] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);

  const rek = useMemo(() => (data ? cariJamTerbaik(data.acara, data.hitungan, data.terisi, 1)[0] : undefined), [data]);

  if (memuat && !data) return <Memuat />;
  if (galat && !data) return <LayarGalat pesan={galat} ulang={muat} />;
  if (!data) return <Memuat />;

  const a = data.acara;
  const k = kode.toLowerCase();
  const by = (s: StatusHadir | null) => data.peserta.filter((p) => p.status_hadir === s);
  const datang = by('datang');
  const mungkin = by('mungkin');
  const tidak = by('belum_bisa');
  const belum = by(null);
  const n = data.peserta.length;
  const grup: Grup[] = [
    { judul: 'Datang', titik: W.stabilo, orang: datang },
    { judul: 'Mungkin', titik: W.lila3, orang: mungkin },
    { judul: 'Belum bisa', titik: W.redup, orang: tidak },
    { judul: 'Belum mengisi jam', titik: W.merah, orang: belum, putus: true },
  ].filter((g) => g.orang.length > 0);

  const waktu = a.waktu_final || rek?.mulai || null;
  const tgl = waktu ? pecahSlot(waktu).tanggal : null;
  const keterangan = tgl
    ? `${HARI_PENDEK[hariKe(tgl)]} ${tglAngka(tgl)} ${namaBulan(tgl).toUpperCase()} · ${a.status === 'terkunci' ? 'DIKUNCI' : a.status === 'selesai' ? 'SELESAI' : 'JAM TERBAIK SEMENTARA'}`
    : 'BELUM ADA JAM TERBAIK';

  // Indeks warna avatar tetap per orang di semua grup.
  const idx = new Map(data.peserta.map((p, i) => [p.id, i]));

  const simpanStatus = async () => {
    if (!ikatan?.akses) return;
    setKirim(true);
    setPesan(null);
    try {
      setData(await api.simpan(kode, ikatan, { status_hadir: status }));
      setUbah(false);
    } catch (e) {
      setPesan((e as Error).message);
    } finally {
      setKirim(false);
    }
  };

  return (
    <Layar
      bawah={
        <>
          <Pita teks={pesan} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {data.saya && a.status !== 'selesai' ? (
              <Tombol
                judul="Ubah status hadirku"
                varian="putih"
                tinggi={54}
                radius={18}
                ukuranTeks={14}
                style={{ flex: 1 }}
                onPress={() => {
                  setStatus(data.saya?.status_hadir || 'datang');
                  setUbah(true);
                }}
              />
            ) : !data.saya && a.status !== 'selesai' ? (
              <Tombol judul="Gabung" varian="putih" tinggi={54} radius={18} ukuranTeks={14} style={{ flex: 1 }} onPress={() => router.push(`/a/${k}`)} />
            ) : null}
            {a.waktu_final ? (
              <Tombol judul="Lihat kartu" tinggi={54} radius={18} ukuranTeks={14} style={{ flex: 1, boxShadow: undefined }} onPress={() => router.push(`/a/${k}/kartu`)} />
            ) : (
              <Tombol judul="Lihat jam terbaik" tinggi={54} radius={18} ukuranTeks={14} style={{ flex: 1, boxShadow: undefined }} onPress={() => router.push(`/a/${k}/hasil`)} />
            )}
          </View>
        </>
      }
    >
      <Kepala judul="Siapa ikut" sub={a.judul} cadangan="/" />

      <View style={{ marginTop: 16, marginHorizontal: 16, backgroundColor: W.tinta, borderRadius: 24, paddingVertical: 16, paddingHorizontal: 18, gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ gap: 4, flexShrink: 1 }}>
            <T style={{ fontFamily: F.teks8, fontSize: 11, letterSpacing: 0.8, color: W.lilaRedup }}>{keterangan}</T>
            {waktu ? (
              <View style={{ alignSelf: 'flex-start', backgroundColor: W.stabilo, borderRadius: 9, paddingVertical: 2, paddingHorizontal: 8 }}>
                <T style={{ fontFamily: F.ramping9, fontSize: 32, lineHeight: 34 }}>{labelJam(waktu, a.durasi_menit, a.menit_mulai)}</T>
              </View>
            ) : (
              <T style={{ fontFamily: F.teks7, fontSize: 14, color: W.putih }}>Menunggu teman mengisi jam.</T>
            )}
          </View>
          <T style={{ fontFamily: F.ramping9, fontSize: 44, lineHeight: 46, color: W.putih }}>
            {datang.length}
            <T style={{ fontFamily: F.ramping9, fontSize: 20, color: W.lilaRedup }}>/{n}</T>
          </T>
        </View>
        <View aria-hidden style={{ flexDirection: 'row', gap: 3, height: 8 }}>
          {datang.length ? <View style={{ flex: datang.length, borderRadius: 4, backgroundColor: W.stabilo }} /> : null}
          {mungkin.length ? <View style={{ flex: mungkin.length, borderRadius: 4, backgroundColor: W.lila3 }} /> : null}
          {tidak.length ? <View style={{ flex: tidak.length, borderRadius: 4, backgroundColor: W.redup }} /> : null}
          {belum.length ? <View style={{ flex: belum.length, borderRadius: 4, borderWidth: 1.5, borderStyle: 'dashed', borderColor: W.putusGelap }} /> : null}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <T style={{ fontFamily: F.teks7, fontSize: 11.5, color: W.lilaTeks }}>{datang.length} datang</T>
          <T style={{ fontFamily: F.teks7, fontSize: 11.5, color: W.lilaTeks }}>{mungkin.length} mungkin</T>
          <T style={{ fontFamily: F.teks7, fontSize: 11.5, color: W.lilaTeks }}>{tidak.length} belum bisa</T>
          <T style={{ fontFamily: F.teks7, fontSize: 11.5, color: W.merahLembut }}>{belum.length} belum isi</T>
        </View>
      </View>

      {a.foto?.length ? (
        <View style={{ paddingTop: 14 }}>
          <GaleriFoto kode={kode} pembuat={data.peserta.find((p) => p.pembuat)?.id} foto={a.foto} />
        </View>
      ) : null}

      <View style={{ gap: 10, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 8 }}>
        {grup.map((g) => (
          <View
            key={g.judul}
            style={{
              backgroundColor: g.putus ? 'transparent' : W.putih,
              borderRadius: 20,
              paddingVertical: 12,
              paddingRight: 12,
              paddingLeft: 14,
              gap: 10,
              borderWidth: g.putus ? 1.5 : 0,
              borderStyle: 'dashed',
              borderColor: W.putus,
              boxShadow: g.putus ? undefined : bayang.kecil,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: g.titik }} />
                <T accessibilityRole="header" style={{ fontFamily: F.teks8, fontSize: 13 }}>
                  {g.judul}
                </T>
              </View>
              <T style={{ fontFamily: F.teks7, fontSize: 12, color: W.redup }}>{g.orang.length}</T>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {g.orang.map((p) => (
                <Orang key={p.id} p={p} i={idx.get(p.id) || 0} />
              ))}
            </View>
          </View>
        ))}
      </View>

      <Lembar terlihat={ubah} tutup={() => setUbah(false)} label="Ubah status hadir">
        <T style={{ fontFamily: F.lebar9, fontSize: 24, lineHeight: 26, letterSpacing: -0.5 }}>Jadi datang?</T>
        <Segmen
          opsi={[
            { v: 'datang' as StatusHadir, label: 'Datang' },
            { v: 'mungkin' as StatusHadir, label: 'Mungkin' },
            { v: 'belum_bisa' as StatusHadir, label: 'Belum bisa' },
          ]}
          nilai={status}
          ubah={setStatus}
          gaya="ungu"
        />
        {a.status === 'pemilihan' && data.saya ? (
          <T accessibilityRole="button" onPress={() => (setUbah(false), router.push(`/a/${k}/isi`))} style={{ fontFamily: F.teks7, fontSize: 13, color: W.ungu, textAlign: 'center' }}>
            Ubah jam kosongku juga
          </T>
        ) : null}
        <Tombol judul="Simpan" memuat={kirim} onPress={simpanStatus} />
      </Lembar>
    </Layar>
  );
}
