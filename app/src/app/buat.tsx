import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { router } from 'expo-router';
import {
  MAKS_HARI,
  hariIni,
  hariKe,
  namaBulan,
  selisihHari,
  tambahHari,
  tanggalMerah,
  tglAngka,
} from '@shared';
import { F, W } from '@/lib/tema';
import { api } from '@/lib/api';
import { ambilNama, simpanIkatan, simpanNama } from '@/lib/identitas';
import { tautanAcara, tautanPendek } from '@/lib/konfig';
import { bagikanKeWhatsApp, salin, teksUndangan } from '@/lib/bagikan';
import { daftarkanBilaDiizinkan } from '@/lib/notif';
import { Kepala, Label, Layar, Lembar, Pita, Segmen, Stabilo, T, Tombol } from '@/components/ui';

const HARI_KOLOM = ['S', 'S', 'R', 'K', 'J', 'S', 'M'];
const PRESET_JAM = [
  { v: 'malam', label: 'Siang–malam', mulai: 13, selesai: 23 },
  { v: 'kerja', label: 'Pagi–sore', mulai: 8, selesai: 18 },
  { v: 'penuh', label: 'Seharian', mulai: 8, selesai: 23 },
] as const;
type Preset = (typeof PRESET_JAM)[number]['v'];

function Isian({ label, catatan, fokus, ...p }: TextInputProps & { label: string; catatan?: string; fokus?: boolean }) {
  const [aktif, setAktif] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Label>
        {label}
        {catatan ? <T style={{ fontFamily: F.teks6, fontSize: 12, color: W.redup }}> · {catatan}</T> : null}
      </Label>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#A9A8C2"
        onFocus={() => setAktif(true)}
        onBlur={() => setAktif(false)}
        {...p}
        style={{
          height: 48,
          borderWidth: 1.5,
          borderColor: aktif || fokus ? W.ungu : W.garis,
          borderRadius: 14,
          backgroundColor: W.putih,
          paddingHorizontal: 14,
          fontFamily: F.teks7,
          fontSize: 15,
          color: W.tinta,
        }}
      />
    </View>
  );
}

export default function Buat() {
  const zona = -new Date().getTimezoneOffset();
  const hari0 = hariIni(zona);
  // Kalender 4 minggu mulai Senin minggu ini.
  const awalKalender = tambahHari(hari0, -((hariKe(hari0) + 6) % 7));
  const [namaTersimpan, setNamaTersimpan] = useState<string | null>(null);
  const [nama, setNama] = useState('');
  const [judul, setJudul] = useState('');
  const [lokasi, setLokasi] = useState('');
  const [mulai, setMulai] = useState(tambahHari(hari0, 1));
  const [selesai, setSelesai] = useState(tambahHari(hari0, 7));
  const [memilihAkhir, setMemilihAkhir] = useState(false);
  const [durasi, setDurasi] = useState(3);
  const [preset, setPreset] = useState<Preset>('malam');
  const [kirim, setKirim] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [jadi, setJadi] = useState<{ kode: string } | null>(null);
  const [tersalin, setTersalin] = useState(false);

  useEffect(() => {
    ambilNama().then((n) => {
      setNamaTersimpan(n);
      setNama(n);
    });
  }, []);

  const kalender = useMemo(() => Array.from({ length: 28 }, (_, i) => tambahHari(awalKalender, i)), [awalKalender]);
  const jumlahHari = selisihHari(mulai, selesai) + 1;

  const ketuk = (t: string) => {
    if (t < hari0) return;
    if (!memilihAkhir || t < mulai || selisihHari(mulai, t) >= MAKS_HARI) {
      setMulai(t);
      setSelesai(t);
      setMemilihAkhir(true);
    } else {
      setSelesai(t);
      setMemilihAkhir(false);
    }
  };

  const buat = async () => {
    setGalat(null);
    if (!nama.trim()) return setGalat('Isi namamu dulu, biar teman tahu siapa yang ngajak.');
    if (!judul.trim()) return setGalat('Kasih nama acaranya dulu, misal "Bukber Alumni SMA".');
    const p = PRESET_JAM.find((x) => x.v === preset)!;
    setKirim(true);
    try {
      const r = await api.buat({
        judul: judul.trim(),
        nama: nama.trim(),
        lokasi: lokasi.trim() || undefined,
        tanggal_mulai: mulai,
        tanggal_selesai: selesai,
        durasi_menit: durasi * 60,
        jam_mulai: p.mulai,
        jam_selesai: p.selesai,
      });
      await simpanNama(nama);
      await simpanIkatan(r.kode, { akses: r.kode_akses, kelola: r.kode_pengelola, pid: r.peserta_id });
      daftarkanBilaDiizinkan(r.kode);
      setJadi({ kode: r.kode });
    } catch (e) {
      setGalat((e as Error).message);
    } finally {
      setKirim(false);
    }
  };

  const teks = jadi
    ? teksUndangan({ judul, kode: jadi.kode, tanggal_mulai: mulai, tanggal_selesai: selesai, lokasi: lokasi.trim() || null }, nama.trim())
    : '';

  return (
    <Layar
      bawah={
        <>
          <Pita teks={galat} />
          <Tombol judul="Buat acara" onPress={buat} memuat={kirim} />
        </>
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 16 }}>
        <Kepala />
        <T style={{ fontFamily: F.teks7, fontSize: 13, color: W.redup, position: 'absolute', right: 16 }}>Tanpa akun · ±30 detik</T>
      </View>

      <View style={{ marginTop: 16, marginHorizontal: 20 }}>
        <T accessibilityRole="header" style={{ fontFamily: F.lebar9, fontSize: 30, lineHeight: 31, letterSpacing: -0.8 }}>
          Mau kumpul
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <T style={{ fontFamily: F.lebar9, fontSize: 30, lineHeight: 31, letterSpacing: -0.8 }}>di mana &amp; </T>
          <Stabilo atas={0.55} style={{ fontFamily: F.lebar9, fontSize: 30, lineHeight: 31, letterSpacing: -0.8 }}>
            kapan?
          </Stabilo>
        </View>
      </View>

      <View style={{ marginTop: 18, marginHorizontal: 16, backgroundColor: W.putih, borderRadius: 24, padding: 16, gap: 16, boxShadow: '0px 1px 2px rgba(21,19,58,0.06), 0px 10px 26px rgba(21,19,58,0.07)' }}>
        {namaTersimpan === '' ? <Isian label="Nama kamu" value={nama} onChangeText={setNama} placeholder="Raka" maxLength={40} autoComplete="name" /> : null}
        <Isian label="Nama acara" value={judul} onChangeText={setJudul} placeholder="Bukber Alumni SMA" maxLength={80} fokus={!judul} />

        <View accessibilityRole="none">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Label>Tanggal yang ditawarkan</Label>
            <T style={{ fontFamily: F.teks8, fontSize: 12, color: W.ungu }}>
              {memilihAkhir ? 'Ketuk tanggal akhir' : `${jumlahHari} hari`}
            </T>
          </View>
          <View style={{ flexDirection: 'row', marginBottom: 6 }}>
            {HARI_KOLOM.map((l, i) => (
              <T key={i} style={{ flex: 1, textAlign: 'center', fontFamily: F.teks8, fontSize: 10, color: i === 6 ? W.merah : W.redup }}>
                {l}
              </T>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 }}>
            {kalender.map((t, i) => {
              const lewat = t < hari0;
              const dalam = t >= mulai && t <= selesai;
              const kol = i % 7;
              const awal = t === mulai || (dalam && kol === 0);
              const akhir = t === selesai || (dalam && kol === 6);
              const merah = tanggalMerah(t);
              const blnBaru = tglAngka(t) === 1;
              return (
                <Pressable
                  key={t}
                  disabled={lewat}
                  onPress={() => ketuk(t)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: dalam, disabled: lewat }}
                  accessibilityLabel={`${tglAngka(t)} ${namaBulan(t, true)}`}
                  style={{ width: `${100 / 7}%`, height: 38 }}
                >
                  <View
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: dalam ? W.ungu : 'transparent',
                      borderTopLeftRadius: !dalam || awal ? 12 : 0,
                      borderBottomLeftRadius: !dalam || awal ? 12 : 0,
                      borderTopRightRadius: !dalam || akhir ? 12 : 0,
                      borderBottomRightRadius: !dalam || akhir ? 12 : 0,
                    }}
                  >
                    <T
                      style={{
                        fontFamily: F.ramping9,
                        fontSize: 17,
                        opacity: lewat ? 0.35 : 1,
                        color: dalam ? (merah ? W.merahMuda : W.putih) : merah ? W.merah : W.redup2,
                      }}
                    >
                      {tglAngka(t)}
                    </T>
                    {blnBaru ? (
                      <T style={{ position: 'absolute', top: 1, fontFamily: F.teks8, fontSize: 7.5, color: dalam ? W.lilaTeks : W.redup }}>
                        {namaBulan(t).toUpperCase()}
                      </T>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View>
          <Label style={{ marginBottom: 8 }}>Lama kumpul</Label>
          <Segmen opsi={[1, 2, 3, 4].map((h) => ({ v: h, label: h + ' jam' }))} nilai={durasi} ubah={setDurasi} />
        </View>

        <View>
          <Label style={{ marginBottom: 8 }}>Jam yang ditawarkan</Label>
          <Segmen opsi={PRESET_JAM.map((p) => ({ v: p.v, label: p.label }))} nilai={preset} ubah={setPreset} />
        </View>

        <Isian label="Lokasi" catatan="boleh nanti" value={lokasi} onChangeText={setLokasi} placeholder="Warung Kopi Klotok, Kaliurang" maxLength={120} />
      </View>

      <Lembar terlihat={!!jadi} tutup={() => jadi && router.replace(`/a/${jadi.kode.toLowerCase()}/hasil`)} label="Acara sudah dibuat">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <T style={{ fontFamily: F.lebar9, fontSize: 28, lineHeight: 30, letterSpacing: -0.6 }}>Acaranya sudah </T>
          <Stabilo atas={0.55} style={{ fontFamily: F.lebar9, fontSize: 28, lineHeight: 30, letterSpacing: -0.6 }}>
            jadi.
          </Stabilo>
        </View>
        <T style={{ fontSize: 14, lineHeight: 21, color: W.redup, marginTop: -6 }}>
          Kirim ke grup, lalu tinggalkan. Kamu dapat kabar tiap ada yang mengisi.
        </T>
        {jadi ? (
          <View style={{ backgroundColor: W.latar, borderRadius: 18, paddingVertical: 6, paddingRight: 6, paddingLeft: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <View style={{ gap: 2, flexShrink: 1 }}>
              <T numberOfLines={1} style={{ fontFamily: F.mono6, fontSize: 14 }}>
                {tautanPendek(jadi.kode)}
              </T>
              <T style={{ fontSize: 11, color: W.redup }}>
                Kode <T style={{ fontFamily: F.mono6, letterSpacing: 2, color: W.tinta }}>{jadi.kode}</T>
              </T>
            </View>
            <Tombol
              judul={tersalin ? 'Tersalin' : 'Salin'}
              varian="putih"
              tinggi={44}
              radius={13}
              ukuranTeks={13}
              onPress={async () => {
                await salin(tautanAcara(jadi.kode));
                setTersalin(true);
              }}
              style={{ boxShadow: undefined }}
            />
          </View>
        ) : null}
        <Tombol judul="Bagikan ke WhatsApp" varian="wa" ikon="wa" ukuranTeks={16} onPress={() => bagikanKeWhatsApp(teks)} />
        <Tombol
          judul="Isi jam kosongku dulu"
          varian="teks"
          tinggi={36}
          ukuranTeks={14}
          onPress={() => jadi && router.replace(`/a/${jadi.kode.toLowerCase()}/isi`)}
        />
      </Lembar>
    </Layar>
  );
}

