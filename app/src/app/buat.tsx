import React, { useEffect, useState } from 'react';
import { Image, Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { router } from 'expo-router';
import { MAKS_HARI, hariIni, tambahHari } from '@shared';
import { F, W } from '@/lib/tema';
import { api } from '@/lib/api';
import { ambilNama, simpanIkatan, simpanNama } from '@/lib/identitas';
import { tautanAcara, tautanPendek } from '@/lib/konfig';
import { bagikanKeWhatsApp, salin, teksUndangan } from '@/lib/bagikan';
import { daftarkanBilaDiizinkan } from '@/lib/notif';
import { Kepala, Label, Layar, Lembar, Pita, Segmen, Stabilo, T, Tombol } from '@/components/ui';
import { KalenderRentang } from '@/components/kalender';
import { InputJam, bacaJam, keRentang } from '@/components/pilihJam';
import { MAKS_FOTO, pilihFoto, type FotoLokal } from '@/lib/foto';
import { Ikon } from '@/components/ui';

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
  const [namaTersimpan, setNamaTersimpan] = useState<string | null>(null);
  const [nama, setNama] = useState('');
  const [judul, setJudul] = useState('');
  const [lokasi, setLokasi] = useState('');
  const [mulai, setMulai] = useState(tambahHari(hari0, 1));
  const [selesai, setSelesai] = useState(tambahHari(hari0, 7));
  const [durasi, setDurasi] = useState(3);
  const [jamMulai, setJamMulai] = useState('13.00');
  const [jamSelesai, setJamSelesai] = useState('22.00');
  const [foto, setFoto] = useState<FotoLokal[]>([]);
  const [kemajuan, setKemajuan] = useState<string | null>(null);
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

  const buat = async () => {
    setGalat(null);
    if (!nama.trim()) return setGalat('Isi namamu dulu, biar teman tahu siapa yang ngajak.');
    if (!judul.trim()) return setGalat('Kasih nama acaranya dulu, misal "Bukber Alumni SMA".');
    const { r: jam, galat: galatJam } = keRentang(bacaJam(jamMulai), bacaJam(jamSelesai), durasi);
    if (!jam) return setGalat(galatJam);
    setKirim(true);
    try {
      const r = await api.buat({
        judul: judul.trim(),
        nama: nama.trim(),
        lokasi: lokasi.trim() || undefined,
        tanggal_mulai: mulai,
        tanggal_selesai: selesai,
        durasi_menit: durasi * 60,
        jam_mulai: jam.jamMulai,
        jam_selesai: jam.jamSelesai,
        menit_mulai: jam.menit,
        foto: foto.map((f) => ({ base64: f.base64, w: f.w, h: f.h })),
      }, setKemajuan);
      await simpanNama(nama);
      await simpanIkatan(r.kode, { akses: r.kode_akses, kelola: r.kode_pengelola, pid: r.peserta_id });
      daftarkanBilaDiizinkan(r.kode);
      setJadi({ kode: r.kode });
    } catch (e) {
      setGalat((e as Error).message);
    } finally {
      setKirim(false);
      setKemajuan(null);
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
          {kemajuan ? <T style={{ textAlign: 'center', fontFamily: F.teks7, fontSize: 12.5, color: W.ungu, marginBottom: 8 }}>{kemajuan}</T> : null}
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

        <View>
          <Label style={{ marginBottom: 8 }}>Tanggal yang ditawarkan</Label>
          <KalenderRentang
            hariIni={hari0}
            mulai={mulai}
            selesai={selesai}
            maksHari={MAKS_HARI}
            ubah={(m, s) => {
              setMulai(m);
              setSelesai(s);
            }}
          />
        </View>

        <View>
          <Label style={{ marginBottom: 8 }}>Lama kumpul</Label>
          <Segmen
            opsi={[1, 2, 3, 4].map((h) => ({ v: h, label: h + ' jam' }))}
            nilai={durasi}
            ubah={setDurasi}
          />
        </View>

        <View>
          <Label style={{ marginBottom: 8 }}>Jam yang ditawarkan</Label>
          <InputJam mulai={jamMulai} selesai={jamSelesai} ubahMulai={setJamMulai} ubahSelesai={setJamSelesai} durasiJam={durasi} zonaMenit={zona} />
        </View>

        <Isian label="Lokasi" catatan="boleh nanti" value={lokasi} onChangeText={setLokasi} placeholder="Warung Kopi Klotok, Kaliurang" maxLength={120} />

        <View style={{ gap: 8 }}>
          <Label>
            Poster atau foto menu <T style={{ fontFamily: F.teks6, fontSize: 12, color: W.redup }}>· opsional, maks. {MAKS_FOTO}</T>
          </Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {foto.map((f, i) => (
              <View key={f.uri + i} style={{ width: 92, height: 92, borderRadius: 14, overflow: 'hidden', backgroundColor: W.lila }}>
                <Image source={{ uri: 'data:image/jpeg;base64,' + f.base64 }} style={{ width: 92, height: 92 }} resizeMode="cover" accessibilityLabel={`Foto ${i + 1}`} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Hapus foto ${i + 1}`}
                  onPress={() => setFoto(foto.filter((_, k) => k !== i))}
                  hitSlop={6}
                  style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(21,19,58,0.75)', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Ikon nama="silang" ukuran={14} warna={W.putih} tebal={2.6} />
                </Pressable>
              </View>
            ))}
            {foto.length < MAKS_FOTO ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tambah poster atau foto menu"
                onPress={async () => {
                  try {
                    const baru = await pilihFoto(MAKS_FOTO - foto.length);
                    if (baru.length) setFoto((f) => [...f, ...baru].slice(0, MAKS_FOTO));
                  } catch (e) {
                    setGalat('Gagal membuka foto: ' + (e as Error).message);
                  }
                }}
                style={({ pressed }) => ({
                  width: 92,
                  height: 92,
                  borderRadius: 14,
                  borderWidth: 1.5,
                  borderStyle: 'dashed',
                  borderColor: W.putus,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  backgroundColor: pressed ? W.latar : 'transparent',
                })}
              >
                <Ikon nama="tambah" ukuran={20} warna={W.ungu} tebal={2.6} />
                <T style={{ fontFamily: F.teks7, fontSize: 11, color: W.ungu }}>Tambah foto</T>
              </Pressable>
            ) : null}
          </View>
          <T style={{ fontSize: 12, color: W.redup, lineHeight: 17 }}>Mis. poster acara atau menu kafe. Foto diperkecil & dienkripsi, hanya teman yang punya tautan bisa melihatnya.</T>
        </View>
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

