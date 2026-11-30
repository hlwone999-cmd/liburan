import React, { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { router } from 'expo-router';
import { inisial } from '@shared';
import { F, PALET_AVATAR, W, bayang } from '@/lib/tema';

// ---------- teks ----------

export function T({ style, ...p }: TextProps & { style?: StyleProp<TextStyle> }) {
  return <Text {...p} style={[{ fontFamily: F.teks, color: W.tinta }, style]} />;
}

/** Coretan stabilo kuning di belakang kata (gradien 52%–92% di desain). */
export function Stabilo({
  children,
  style,
  atas = 0.52,
  bawah = 0.08,
  warna = W.stabilo,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  atas?: number;
  bawah?: number;
  warna?: string;
}) {
  return (
    <View style={{ position: 'relative', alignSelf: 'flex-start' }}>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: -1, right: -1, top: `${atas * 100}%`, bottom: `${bawah * 100}%`, backgroundColor: warna }}
      />
      <T style={style}>{children}</T>
    </View>
  );
}

// ---------- ikon (stroke ala Lucide, sesuai desain) ----------

const JALUR: Record<string, string[]> = {
  kembali: ['M15 18l-6-6 6-6'],
  lanjut: ['M9 18l6-6-6-6'],
  tambah: ['M12 5v14M5 12h14'],
  lonceng: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'],
  kalender: ['M3 4h18v18H3zM16 2v4M8 2v4M3 10h18'],
  jam: ['M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0'],
  lokasi: ['M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5'],
  wa: ['M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.5A8.4 8.4 0 1 1 21 11.5z'],
  salin: ['M5 15V5a2 2 0 0 1 2-2h10'],
  bagikan: ['M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7', 'M16 6l-4-4-4 4', 'M12 2v13'],
  unduh: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'],
  centang: ['M20 6L9 17l-5-5'],
  silang: ['M18 6L6 18M6 6l12 12'],
};

export function Ikon({ nama, ukuran = 20, warna = W.tinta, tebal = 2.2 }: { nama: string; ukuran?: number; warna?: string; tebal?: number }) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="none" stroke={warna} strokeWidth={tebal} strokeLinecap="round" strokeLinejoin="round">
      {nama === 'gembok' ? (
        <>
          <Rect x={4} y={11} width={16} height={10} rx={2} />
          <Path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </>
      ) : nama === 'salin' ? (
        <>
          <Rect x={9} y={9} width={12} height={12} rx={2} />
          <Path d={JALUR.salin[0]} />
        </>
      ) : nama === 'pin' ? (
        <>
          <Path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
          <Circle cx={12} cy={10} r={2.5} />
        </>
      ) : (
        (JALUR[nama] || []).map((d, i) => <Path key={i} d={d} />)
      )}
    </Svg>
  );
}

// ---------- tombol ----------

type Varian = 'utama' | 'gelap' | 'putih' | 'stabilo' | 'wa' | 'teks';

const VARIAN: Record<Varian, { bg: string; fg: string; sh?: string }> = {
  utama: { bg: W.ungu, fg: W.putih, sh: bayang.tombol },
  gelap: { bg: W.tinta, fg: W.putih },
  putih: { bg: W.putih, fg: W.tinta, sh: bayang.kecil },
  stabilo: { bg: W.stabilo, fg: W.tinta },
  wa: { bg: W.wa, fg: W.putih },
  teks: { bg: 'transparent', fg: W.ungu },
};

export function Tombol({
  judul,
  onPress,
  varian = 'utama',
  tinggi = 58,
  radius = 20,
  ukuranTeks = 17,
  ikon,
  memuat,
  nonaktif,
  style,
  label,
}: {
  judul: string;
  onPress?: () => void;
  varian?: Varian;
  tinggi?: number;
  radius?: number;
  ukuranTeks?: number;
  ikon?: string;
  memuat?: boolean;
  nonaktif?: boolean;
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  const v = VARIAN[varian];
  const mati = nonaktif || memuat;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label || judul}
      accessibilityState={{ disabled: !!mati, busy: !!memuat }}
      disabled={mati}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height: tinggi,
          borderRadius: radius,
          backgroundColor: v.bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          paddingHorizontal: 16,
          opacity: nonaktif ? 0.45 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        v.sh && !nonaktif ? { boxShadow: v.sh } : null,
        style,
      ]}
    >
      {memuat ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {ikon ? <Ikon nama={ikon} warna={v.fg} /> : null}
          <T style={{ fontFamily: F.teks8, fontSize: ukuranTeks, color: v.fg }}>{judul}</T>
        </>
      )}
    </Pressable>
  );
}

export function TombolBulat({ ikon, label, onPress, ukuran = 44 }: { ikon: string; label: string; onPress?: () => void; ukuran?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({
        width: ukuran,
        height: ukuran,
        borderRadius: ukuran / 2,
        backgroundColor: W.putih,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: bayang.kecil,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Ikon nama={ikon} tebal={2.4} />
    </Pressable>
  );
}

export function kembali(cadangan = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(cadangan as never);
}

// ---------- avatar ----------

export function Avatar({ nama, i, ukuran = 28, tepi, teks }: { nama: string; i: number; ukuran?: number; tepi?: string; teks?: string }) {
  const [bg, fg] = PALET_AVATAR[i % PALET_AVATAR.length];
  return (
    <View
      style={{
        width: ukuran,
        height: ukuran,
        borderRadius: ukuran / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: tepi ? 2.5 : 0,
        borderColor: tepi,
      }}
    >
      <T style={{ fontFamily: F.teks8, fontSize: ukuran * 0.36, color: fg }}>{teks ?? inisial(nama)}</T>
    </View>
  );
}

export function TumpukanWajah({ nama, maks = 4, ukuran = 32, tepi = W.latar }: { nama: string[]; maks?: number; ukuran?: number; tepi?: string }) {
  const tampil = nama.slice(0, maks);
  const sisa = nama.length - tampil.length;
  return (
    <View style={{ flexDirection: 'row', paddingLeft: 8 }}>
      {tampil.map((n, i) => (
        <View key={i} style={{ marginLeft: -8 }}>
          <Avatar nama={n} i={i} ukuran={ukuran} tepi={tepi} />
        </View>
      ))}
      {sisa > 0 ? (
        <View style={{ marginLeft: -8 }}>
          <Avatar nama="" i={4} ukuran={ukuran} tepi={tepi} teks={'+' + sisa} />
        </View>
      ) : null}
    </View>
  );
}

// ---------- tata letak ----------

/** Bingkai layar: latar, area aman, lebar maks 440 di desktop. */
export function Layar({
  children,
  gulir = true,
  bawah,
  latar = W.latar,
  warnaAtas,
  style,
}: {
  children: ReactNode;
  gulir?: boolean;
  bawah?: ReactNode;
  latar?: string;
  /** Warna area bar status (default sama dengan latar). */
  warnaAtas?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const ins = useSafeAreaInsets();
  const isi = <View style={[{ paddingTop: 8, flexGrow: 1 }, style]}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: Platform.OS === 'web' ? '#E7E8F4' : latar, alignItems: 'center' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 440, backgroundColor: latar }}>
        <View style={{ height: Math.max(ins.top, 12), backgroundColor: warnaAtas ?? latar }} />
        {gulir ? (
          <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {isi}
          </ScrollView>
        ) : (
          <View style={{ flex: 1 }}>{isi}</View>
        )}
        {bawah ? <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(ins.bottom, 16) + 12 }}>{bawah}</View> : null}
      </View>
    </View>
  );
}

export function Kepala({ judul, sub, kanan, cadangan }: { judul?: string; sub?: string; kanan?: ReactNode; cadangan?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 }}>
      <TombolBulat ikon="kembali" label="Kembali" onPress={() => kembali(cadangan)} />
      {judul ? (
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T accessibilityRole="header" style={{ fontFamily: F.lebar9, fontSize: 22, lineHeight: 24, letterSpacing: -0.5 }}>
            {judul}
          </T>
          {sub ? (
            <T numberOfLines={1} style={{ fontSize: 12, color: W.redup }}>
              {sub}
            </T>
          ) : null}
        </View>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      {kanan}
    </View>
  );
}

export function Kartu({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ backgroundColor: W.putih, borderRadius: 24, boxShadow: bayang.panel }, style]}>{children}</View>;
}

export function Memuat() {
  return (
    <Layar gulir={false}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={W.ungu} size="large" />
      </View>
    </Layar>
  );
}

export function LayarGalat({ pesan, ulang }: { pesan: string; ulang?: () => void }) {
  return (
    <Layar gulir={false}>
      <Kepala />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
        <T style={{ fontFamily: F.lebar9, fontSize: 24, textAlign: 'center' }}>Waduh.</T>
        <T style={{ fontSize: 15, color: W.redup, textAlign: 'center', lineHeight: 22 }}>{pesan}</T>
        {ulang ? <Tombol judul="Coba lagi" onPress={ulang} varian="gelap" tinggi={50} ukuranTeks={15} /> : null}
        <Tombol judul="Ke beranda" varian="teks" tinggi={44} ukuranTeks={14} onPress={() => router.replace('/')} />
      </View>
    </Layar>
  );
}

// ---------- lembar bawah ----------

export function Lembar({ terlihat, tutup, children, label }: { terlihat: boolean; tutup: () => void; children: ReactNode; label: string }) {
  const ins = useSafeAreaInsets();
  return (
    <Modal visible={terlihat} transparent animationType="fade" onRequestClose={tutup} statusBarTranslucent>
      <View style={{ flex: 1, alignItems: 'center', backgroundColor: 'rgba(21,19,58,0.5)' }}>
        <Pressable accessibilityLabel="Tutup" style={StyleSheet.absoluteFill} onPress={tutup} />
        <View style={{ flex: 1 }} pointerEvents="none" />
        <View
          accessibilityViewIsModal
          aria-label={label}
          role="dialog"
          style={{
            width: '100%',
            maxWidth: 440,
            backgroundColor: W.putih,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            paddingTop: 12,
            paddingHorizontal: 20,
            paddingBottom: Math.max(ins.bottom, 16) + 16,
            gap: 16,
          }}
        >
          <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: W.garis, alignSelf: 'center' }} />
          {children}
        </View>
      </View>
    </Modal>
  );
}

/** Pesan singkat di atas tombol bawah. */
export function Pita({ teks, warna = W.merah }: { teks: string | null; warna?: string }) {
  if (!teks) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: W.pink, borderRadius: 14, padding: 12, marginBottom: 10 }}>
      <T style={{ color: warna === W.merah ? W.pinkTinta : warna, fontFamily: F.teks7, fontSize: 13, lineHeight: 18 }}>{teks}</T>
    </View>
  );
}

/** Pilihan segmen (durasi, status hadir). */
export function Segmen<V extends string | number>({
  opsi,
  nilai,
  ubah,
  gaya = 'terang',
}: {
  opsi: { v: V; label: string }[];
  nilai: V;
  ubah: (v: V) => void;
  gaya?: 'terang' | 'ungu';
}) {
  const ungu = gaya === 'ungu';
  return (
    <View
      accessibilityRole="radiogroup"
      style={{ flexDirection: 'row', backgroundColor: ungu ? W.lila : W.latar, borderRadius: ungu ? 16 : 14, padding: 4, gap: 4 }}
    >
      {opsi.map((o) => {
        const on = o.v === nilai;
        return (
          <Pressable
            key={String(o.v)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, checked: on }}
            onPress={() => ubah(o.v)}
            style={{
              flex: 1,
              height: 40,
              borderRadius: ungu ? 12 : 11,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? (ungu ? W.ungu : W.putih) : 'transparent',
              boxShadow: on ? (ungu ? '0px 4px 10px rgba(75,59,230,0.3)' : '0px 2px 6px rgba(21,19,58,0.12)') : undefined,
            }}
          >
            <T style={{ fontFamily: F.teks8, fontSize: ungu ? 13 : 14, color: ungu ? (on ? W.putih : W.ungu) : W.tinta }}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export const Label = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => (
  <T style={[{ fontFamily: F.teks8, fontSize: 12, color: W.redup }, style]}>{children}</T>
);
