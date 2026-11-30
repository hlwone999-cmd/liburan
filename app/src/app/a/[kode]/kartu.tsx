import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, View, useWindowDimensions } from 'react-native';
import { Redirect } from 'expo-router';
import { F, W, diWeb } from '@/lib/tema';
import { useAcara } from '@/lib/useAcara';
import { dataKartu } from '@/lib/dataKartu';
import { bagikanKartu, pratinjauWeb, simpanKartu } from '@/lib/ekspor';
import { KartuUndangan, type RefKartu } from '@/components/kartu';
import { Kepala, Layar, LayarGalat, Memuat, Pita, T, Tombol } from '@/components/ui';

export default function Kartu() {
  const { kode, data, galat, memuat, muat } = useAcara();
  const { width } = useWindowDimensions();
  const ref = useRef<RefKartu>(null);
  const [kirim, setKirim] = useState<'bagi' | 'simpan' | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [gambar, setGambar] = useState<string | null>(null);

  const d = useMemo(() => (data ? dataKartu(data) : null), [data]);

  useEffect(() => {
    if (diWeb && d) pratinjauWeb(d).then(setGambar).catch(() => setGambar(null));
  }, [d]);

  if (memuat && !data) return <Memuat />;
  if (galat && !data) return <LayarGalat pesan={galat} ulang={muat} />;
  if (!data) return <Memuat />;
  if (!d) return <Redirect href={`/a/${kode.toLowerCase()}/hasil`} />;

  const lebar = Math.min(width, 440) - 32;
  const skala = lebar / 540;

  const jalankan = async (jenis: 'bagi' | 'simpan') => {
    setKirim(jenis);
    setPesan(null);
    try {
      const r = await (jenis === 'bagi' ? bagikanKartu : simpanKartu)(ref, d);
      if (r === 'diunduh') setPesan('Gambar 1080×1350 tersimpan. Kirim ke grup dari galeri.');
    } catch (e) {
      setPesan('Gagal membuat gambar: ' + (e as Error).message);
    } finally {
      setKirim(null);
    }
  };

  return (
    <Layar
      bawah={
        <>
          <Pita teks={pesan} warna={pesan?.startsWith('Gagal') ? W.merah : W.ungu} />
          <View style={{ gap: 8 }}>
            <Tombol judul="Bagikan ke grup" varian="wa" ikon="wa" ukuranTeks={16} memuat={kirim === 'bagi'} onPress={() => jalankan('bagi')} />
            {diWeb ? (
              <Tombol judul="Unduh gambar" varian="putih" ikon="unduh" tinggi={46} radius={16} ukuranTeks={14} memuat={kirim === 'simpan'} onPress={() => jalankan('simpan')} />
            ) : null}
          </View>
        </>
      }
    >
      <Kepala judul="Kartu undangan" sub="Siap kirim ke grup · 1080×1350" cadangan={`/a/${kode.toLowerCase()}/siapa`} />
      <View style={{ marginTop: 18, marginHorizontal: 16, width: lebar, height: 675 * skala, borderRadius: 30 * skala, overflow: 'hidden', boxShadow: '0px 18px 40px rgba(21,19,58,0.18)' }}>
        {diWeb ? (
          gambar ? (
            <Image source={{ uri: gambar }} accessibilityLabel={`Kartu undangan ${d.judul}, ${d.hari} ${d.angka} ${d.bulanTahun}, ${d.jam}`} style={{ width: lebar, height: 675 * skala }} />
          ) : (
            <View style={{ flex: 1, backgroundColor: W.ungu }} />
          )
        ) : (
          <View style={{ width: 540, height: 675, transform: [{ scale: skala }], transformOrigin: 'top left' }}>
            <KartuUndangan ref={ref} d={d} />
          </View>
        )}
      </View>
      <T style={{ marginTop: 12, marginHorizontal: 22, fontSize: 12, color: W.redup, fontFamily: F.teks6, textAlign: 'center' }}>
        Digambar langsung di {diWeb ? 'browser' : 'HP'}-mu — tidak perlu internet untuk membuatnya.
      </T>
    </Layar>
  );
}
