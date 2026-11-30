import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import {
  HARI_PANJANG,
  HARI_SINGKAT,
  cariJamTerbaik,
  daftarHari,
  hariKe,
  jendelaValid,
  labelJam,
  namaBulan,
  pecahSlot,
  slotDalamJendela,
  tglAngka,
} from '@shared';
import { F, W, bayang } from '@/lib/tema';
import { api } from '@/lib/api';
import { useAcara } from '@/lib/useAcara';
import { tautanAcara } from '@/lib/konfig';
import { bagikanKeWhatsApp, salin, teksUndangan } from '@/lib/bagikan';
import { GridPanas, PemilihMinggu, halamanHari } from '@/components/grid';
import { Ikon, Layar, LayarGalat, Lembar, Memuat, Pita, T, Tombol, TombolBulat, kembali } from '@/components/ui';

const tglPanjang = (t: string) => `${HARI_PANJANG[hariKe(t)]}, ${tglAngka(t)} ${namaBulan(t)}`;

export default function Hasil() {
  const { kode, data, setData, ikatan, galat, memuat, muat } = useAcara({ segarkan: true });
  const [pilihan, setPilihan] = useState<string | null>(null);
  const [hal, setHal] = useState<number | null>(null);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [kirim, setKirim] = useState<'kunci' | 'ingat' | 'buka' | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [dikabari, setDikabari] = useState<number | null>(null);
  const [belumIsi, setBelumIsi] = useState<{ nama: string[]; push: number } | null>(null);
  const [tersalin, setTersalin] = useState(false);

  const hari = useMemo(() => (data ? daftarHari(data.acara.tanggal_mulai, data.acara.tanggal_selesai) : []), [data]);
  const halaman = useMemo(() => halamanHari(hari), [hari]);
  const rek = useMemo(() => (data ? cariJamTerbaik(data.acara, data.hitungan, data.terisi) : []), [data]);

  if (memuat && !data) return <Memuat />;
  if (galat && !data) return <LayarGalat pesan={galat} ulang={muat} />;
  if (!data) return <Memuat />;

  const a = data.acara;
  const k = kode.toLowerCase();
  const buka = a.status === 'pemilihan';
  const sudahIsi = data.peserta.filter((p) => p.sudah_isi).length;
  const belum = data.peserta.length - sudahIsi;
  const hitung = (m: string) => Math.min(...slotDalamJendela(m, a.durasi_menit).map((s) => data.hitungan[s] || 0));

  // Jendela yang disorot: waktu final > pilihan pengelola > rekomendasi teratas.
  const sorot = a.waktu_final || pilihan || rek[0]?.mulai || null;
  const halAktif = hal ?? (sorot ? Math.max(0, Math.floor(hari.indexOf(pecahSlot(sorot).tanggal) / 7)) : 0);
  const hariTampil = halaman[Math.min(halAktif, halaman.length - 1)] || [];

  let atas: string;
  let tanggal: string | null = null;
  let jam: string | null = null;
  if (a.waktu_final) {
    atas = a.status === 'selesai' ? 'SUDAH SELESAI' : 'WAKTU ACARA · DIKUNCI';
    tanggal = tglPanjang(pecahSlot(a.waktu_final).tanggal);
    jam = labelJam(a.waktu_final, a.durasi_menit, a.menit_mulai);
  } else if (sorot) {
    const v = hitung(sorot);
    atas = pilihan ? `PILIHANMU · ${v} DARI ${data.terisi} BISA` : v >= data.terisi ? 'SEMUA YANG MENGISI BISA' : `PALING BANYAK BISA · ${v} DARI ${data.terisi}`;
    tanggal = tglPanjang(pecahSlot(sorot).tanggal);
    jam = labelJam(sorot, a.durasi_menit, a.menit_mulai);
  } else {
    atas = sudahIsi === 0 ? 'BELUM ADA YANG MENGISI' : 'BELUM ADA JAM YANG PAS';
  }
  const cadangan = !a.waktu_final ? rek.find((r) => r.mulai !== sorot && pecahSlot(r.mulai).tanggal !== (sorot && pecahSlot(sorot).tanggal)) : undefined;

  const pilihSel = data.pengelola && buka
    ? (s: string) => {
        if (jendelaValid(a, s)) setPilihan(s === pilihan ? null : s);
        else {
          // Geser ke jam mulai terakhir yang masih muat dalam rentang hari itu.
          const { tanggal: t } = pecahSlot(s);
          const mulai = `${t}T${String(a.jam_selesai - Math.round(a.durasi_menit / 60)).padStart(2, '0')}`;
          if (jendelaValid(a, mulai)) setPilihan(mulai);
        }
      }
    : undefined;

  const kunci = async () => {
    if (!sorot || !ikatan) return;
    setKirim('kunci');
    setPesan(null);
    try {
      const r = await api.kunci(kode, ikatan, sorot);
      setData(r);
      setDikabari(r.dikabari);
      setKonfirmasi(false);
      setPilihan(null);
    } catch (e) {
      setPesan((e as Error).message);
      setKonfirmasi(false);
    } finally {
      setKirim(null);
    }
  };

  const ingatkan = async () => {
    if (!ikatan) return;
    setKirim('ingat');
    setPesan(null);
    try {
      const r = await api.ingatkan(kode, ikatan);
      setBelumIsi({ nama: r.belum, push: r.push_terkirim });
      muat();
    } catch (e) {
      setPesan((e as Error).message);
    } finally {
      setKirim(null);
    }
  };

  const bukaKunci = async () => {
    if (!ikatan) return;
    setKirim('buka');
    try {
      setData(await api.buka(kode, ikatan));
      setDikabari(null);
    } catch (e) {
      setPesan((e as Error).message);
    } finally {
      setKirim(null);
    }
  };

  const undangan = teksUndangan(a, a.pembuat_nama);

  let bawah: React.ReactNode;
  if (a.status !== 'pemilihan') {
    bawah = (
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 4 }}>
          <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: W.lila, alignItems: 'center', justifyContent: 'center' }}>
            <Ikon nama="gembok" ukuran={15} warna={W.ungu} tebal={2.6} />
          </View>
          <T style={{ fontFamily: F.teks7, fontSize: 13.5, flex: 1 }}>
            {dikabari !== null ? `Dikunci. ${dikabari} peserta sudah dikabari.` : 'Waktu acara sudah dikunci.'}
          </T>
          {data.pengelola && a.status === 'terkunci' ? (
            <T accessibilityRole="button" onPress={bukaKunci} style={{ fontFamily: F.teks8, fontSize: 13, color: W.ungu }}>
              {kirim === 'buka' ? '…' : 'Buka lagi'}
            </T>
          ) : null}
        </View>
        <Tombol judul="Buat kartu undangan" varian="stabilo" ukuranTeks={16} onPress={() => router.push(`/a/${k}/kartu`)} />
      </View>
    );
  } else if (data.pengelola) {
    bawah = (
      <View style={{ gap: 8 }}>
        <Tombol judul="Jadikan waktu acara" varian="gelap" ukuranTeks={16} nonaktif={!sorot} onPress={() => setKonfirmasi(true)} />
        <Tombol
          judul={data.sudah_diingatkan ? 'Yang belum isi sudah diingatkan' : `Ingatkan yang belum isi (${belum})`}
          varian="putih"
          tinggi={46}
          radius={16}
          ukuranTeks={14}
          nonaktif={data.sudah_diingatkan || belum === 0}
          memuat={kirim === 'ingat'}
          onPress={ingatkan}
        />
      </View>
    );
  } else {
    bawah = (
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {data.saya ? (
          <Tombol judul="Ubah jam kosongku" varian="gelap" tinggi={54} radius={18} ukuranTeks={14} style={{ flex: 1 }} onPress={() => router.push(`/a/${k}/isi`)} />
        ) : null}
        <Tombol judul="Ajak teman" varian="putih" tinggi={54} radius={18} ukuranTeks={14} ikon="wa" style={{ flex: 1 }} onPress={() => bagikanKeWhatsApp(undangan)} />
      </View>
    );
  }

  return (
    <Layar
      bawah={
        <>
          <Pita teks={pesan} />
          {bawah}
        </>
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
        <TombolBulat ikon="kembali" label="Kembali" onPress={() => kembali('/')} />
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/a/${k}/siapa`)}
          style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: W.putih, flexDirection: 'row', alignItems: 'center', gap: 6, boxShadow: bayang.kecil }}
        >
          <T style={{ fontFamily: F.teks8, fontSize: 13 }}>
            {sudahIsi} dari {data.peserta.length} sudah isi
          </T>
          <Ikon nama="lanjut" ukuran={14} tebal={2.6} />
        </Pressable>
      </View>

      <View
        accessibilityLabel="Jam terbaik"
        style={{ marginTop: 14, marginHorizontal: 16, backgroundColor: a.waktu_final ? W.tinta : W.ungu, borderRadius: 26, paddingTop: 18, paddingHorizontal: 18, paddingBottom: 16, gap: 8, boxShadow: a.waktu_final ? undefined : '0px 14px 30px rgba(75,59,230,0.28)' }}
      >
        <T style={{ fontFamily: F.teks8, fontSize: 11, letterSpacing: 0.8, color: W.lilaTeks }}>{atas}</T>
        {tanggal ? (
          <>
            <T style={{ fontFamily: F.lebar9, fontSize: 28, lineHeight: 30, letterSpacing: -0.6, color: W.putih }}>{tanggal}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <View style={{ backgroundColor: W.stabilo, borderRadius: 10, paddingVertical: 4, paddingHorizontal: 10 }}>
                <T style={{ fontFamily: F.ramping9, fontSize: 30, lineHeight: 32 }}>{jam}</T>
              </View>
              {cadangan ? (
                <T style={{ fontFamily: F.teks7, fontSize: 12, color: W.lilaTeks }}>
                  Cadangan: {HARI_SINGKAT[hariKe(cadangan.tanggal)]} {tglAngka(cadangan.tanggal)} · {cadangan.bisa} orang
                </T>
              ) : null}
            </View>
          </>
        ) : (
          <T style={{ fontSize: 14, lineHeight: 20, color: W.putih }}>
            {sudahIsi === 0 ? 'Bagikan tautan ke grup. Jam terbaik muncul begitu teman mulai mengisi.' : 'Belum ada rentang yang muat untuk durasi acara. Ajak lebih banyak teman mengisi.'}
          </T>
        )}
      </View>

      {data.pengelola && buka ? (
        <T style={{ fontSize: 12, color: W.redup, marginTop: 10, marginHorizontal: 22 }}>Ketuk kotak di tabel untuk memilih jam mulai lain.</T>
      ) : null}

      <View style={{ marginTop: 12 }}>
        <PemilihMinggu halaman={halaman} aktif={halAktif} ubah={setHal} />
      </View>
      <View style={{ marginHorizontal: 12, backgroundColor: W.putih, borderRadius: 24, paddingTop: 12, paddingBottom: 10, paddingLeft: 6, paddingRight: 10, boxShadow: bayang.panel }}>
        <GridPanas
          hari={hariTampil}
          jamMulai={a.jam_mulai}
          jamSelesai={a.jam_selesai}
          menit={a.menit_mulai}
          hitungan={data.hitungan}
          total={data.terisi}
          durasiMenit={a.durasi_menit}
          pilihan={sorot}
          pilih={pilihSel}
          tinggiBaris={a.jam_selesai - a.jam_mulai > 12 ? 24 : 29}
        />
      </View>

      {data.pengelola && buka ? (
        <View style={{ marginTop: 14, marginHorizontal: 16, gap: 8 }}>
          <Tombol judul="Bagikan tautan ke grup" varian="wa" ikon="wa" tinggi={48} radius={16} ukuranTeks={14} onPress={() => bagikanKeWhatsApp(undangan)} />
          {ikatan?.kelola ? (
            <T
              accessibilityRole="button"
              onPress={async () => {
                await salin(`${tautanAcara(kode)}?kelola=${encodeURIComponent(ikatan.kelola!)}`);
                setTersalin(true);
              }}
              style={{ textAlign: 'center', fontFamily: F.teks7, fontSize: 12.5, color: W.redup, paddingVertical: 6 }}
            >
              {tersalin ? 'Tautan pengelola tersalin — simpan, jangan dibagikan ke grup.' : 'Salin tautan pengelola (buka di perangkat lain)'}
            </T>
          ) : null}
        </View>
      ) : null}
      <View style={{ height: 8 }} />

      <Lembar terlihat={konfirmasi} tutup={() => setKonfirmasi(false)} label="Kunci waktu acara">
        <T style={{ fontFamily: F.lebar9, fontSize: 24, lineHeight: 26, letterSpacing: -0.5 }}>Jadikan waktu acara?</T>
        {sorot ? (
          <View style={{ backgroundColor: W.latar, borderRadius: 18, padding: 14, gap: 6 }}>
            <T style={{ fontFamily: F.teks8, fontSize: 16 }}>{tglPanjang(pecahSlot(sorot).tanggal)}</T>
            <View style={{ alignSelf: 'flex-start', backgroundColor: W.stabilo, borderRadius: 8, paddingVertical: 2, paddingHorizontal: 8 }}>
              <T style={{ fontFamily: F.ramping9, fontSize: 22 }}>{labelJam(sorot, a.durasi_menit, a.menit_mulai)}</T>
            </View>
            <T style={{ fontSize: 13, color: W.redup }}>
              {hitung(sorot)} dari {data.terisi} orang bisa. Semua peserta dapat notifikasi dan pengingat H-1 serta 2 jam sebelumnya.
            </T>
          </View>
        ) : null}
        <Tombol judul="Ya, kunci waktunya" varian="gelap" memuat={kirim === 'kunci'} onPress={kunci} />
        <Tombol judul="Batal" varian="teks" tinggi={36} ukuranTeks={14} onPress={() => setKonfirmasi(false)} />
      </Lembar>

      <Lembar terlihat={!!belumIsi} tutup={() => setBelumIsi(null)} label="Pengingat terkirim">
        <T style={{ fontFamily: F.lebar9, fontSize: 24, lineHeight: 26, letterSpacing: -0.5 }}>Sudah diingatkan</T>
        <T style={{ fontSize: 14, lineHeight: 21, color: W.redup, marginTop: -4 }}>
          {belumIsi?.push
            ? `${belumIsi.push} teman yang pakai aplikasi akan dapat notifikasi.`
            : 'Yang belum isi ikut lewat browser, jadi tidak bisa dapat notifikasi.'}{' '}
          Colek juga di grup biar pasti:
        </T>
        {belumIsi?.nama.length ? <T style={{ fontFamily: F.teks7, fontSize: 14 }}>{belumIsi.nama.join(', ')}</T> : null}
        <Tombol
          judul="Colek di WhatsApp"
          varian="wa"
          ikon="wa"
          ukuranTeks={16}
          onPress={() =>
            bagikanKeWhatsApp(`${belumIsi?.nama.join(', ')} — tinggal kalian yang belum isi jam kosong buat *${a.judul}* 🙏\n${tautanAcara(kode)}`)
          }
        />
      </Lembar>
    </Layar>
  );
}
