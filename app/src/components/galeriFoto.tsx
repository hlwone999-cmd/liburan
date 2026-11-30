import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { FotoAcara } from '@shared';
import { ambilFoto } from '@/lib/api';
import { F, W } from '@/lib/tema';
import { Ikon, T } from './ui';

function useFoto(kode: string, pembuat: string | undefined, f: FotoAcara) {
  const [uri, setUri] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let hidup = true;
    if (!pembuat) return;
    ambilFoto(kode, pembuat, f)
      .then((u) => hidup && setUri(u))
      .catch(() => hidup && setUri(null));
    return () => {
      hidup = false;
    };
  }, [kode, pembuat, f]);
  return uri;
}

function Gambar({ kode, pembuat, f, onBuka }: { kode: string; pembuat?: string; f: FotoAcara; onBuka: (uri: string) => void }) {
  const uri = useFoto(kode, pembuat, f);
  const tinggi = 132;
  const lebar = Math.max(88, Math.min(220, (tinggi * f.w) / Math.max(1, f.h)));
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel="Poster atau menu. Ketuk untuk memperbesar."
      disabled={!uri}
      onPress={() => uri && onBuka(uri)}
      style={{ width: lebar, height: tinggi, borderRadius: 16, overflow: 'hidden', backgroundColor: W.lila, alignItems: 'center', justifyContent: 'center' }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: lebar, height: tinggi }} resizeMode="cover" />
      ) : uri === null ? (
        <T style={{ fontSize: 11, color: W.redup, textAlign: 'center', padding: 8 }}>Foto belum bisa dimuat</T>
      ) : (
        <ActivityIndicator color={W.ungu} />
      )}
    </Pressable>
  );
}

/** Poster / foto menu acara. Tampil hanya bila acara punya foto. */
export function GaleriFoto({ kode, pembuat, foto, judul = 'Poster & menu' }: { kode: string; pembuat?: string; foto: FotoAcara[]; judul?: string }) {
  const [besar, setBesar] = useState<string | null>(null);
  const { width, height } = useWindowDimensions();
  const ins = useSafeAreaInsets();
  if (!foto?.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <T style={{ fontFamily: F.teks8, fontSize: 12, color: W.redup, paddingHorizontal: 22 }}>{judul}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {foto.map((f) => (
          <Gambar key={f.id} kode={kode} pembuat={pembuat} f={f} onBuka={setBesar} />
        ))}
      </ScrollView>
      <Modal visible={!!besar} transparent animationType="fade" onRequestClose={() => setBesar(null)} statusBarTranslucent>
        <View style={{ flex: 1, backgroundColor: 'rgba(10,9,30,0.94)' }}>
          <ScrollView
            maximumZoomScale={4}
            minimumZoomScale={1}
            centerContent
            contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center' }}
          >
            {besar ? <Image source={{ uri: besar }} style={{ width, height: height * 0.86 }} resizeMode="contain" accessibilityLabel="Foto acara" /> : null}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tutup foto"
            onPress={() => setBesar(null)}
            style={{ position: 'absolute', top: Math.max(ins.top, 12) + 8, right: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: W.putih, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ikon nama="silang" />
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}
