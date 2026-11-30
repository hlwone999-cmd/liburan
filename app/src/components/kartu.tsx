import React, { forwardRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { F, W } from '@/lib/tema';
import type { DataKartu } from '@/lib/dataKartu';
import { Ikon, T, TumpukanWajah } from './ui';

/** Kartu undangan 540×675 (diekspor 2× menjadi 1080×1350). */
export type RefKartu = ComponentRef<typeof View>;

export const KartuUndangan = forwardRef<RefKartu, { d: DataKartu }>(function KartuUndangan({ d }, ref) {
  return (
    <View ref={ref} collapsable={false} style={{ width: 540, height: 675, backgroundColor: W.ungu, padding: 30, gap: 16 }}>
      <Svg width={540} height={675} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Defs>
          <Pattern id="titik" width={22} height={22} patternUnits="userSpaceOnUse">
            <Circle cx={11} cy={11} r={1.4} fill="rgba(255,255,255,0.14)" />
          </Pattern>
        </Defs>
        <Rect width={540} height={675} fill="url(#titik)" />
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T style={{ fontFamily: F.teks7, fontSize: 14, color: W.lilaTeks }}>Jadi kumpul, ya!</T>
        <T style={{ fontFamily: F.lebar9, fontSize: 20, letterSpacing: -0.4, color: W.putih }}>jadiin</T>
      </View>
      <View style={{ flex: 1, backgroundColor: W.putih, borderRadius: 30, boxShadow: '0px 24px 50px rgba(21,19,58,0.28)' }}>
        <View style={{ paddingTop: 26, paddingHorizontal: 28, flexDirection: 'row', alignItems: 'flex-end', gap: 20 }}>
          <T style={{ fontFamily: F.sempit9, fontSize: 200, lineHeight: 160, height: 152, letterSpacing: -6, color: W.ungu, includeFontPadding: false }}>
            {d.angka}
          </T>
          <View style={{ gap: 10, paddingBottom: 4, flexShrink: 1 }}>
            <T style={{ fontFamily: F.lebar9, fontSize: 30, lineHeight: 32, letterSpacing: -0.5 }}>{d.hari}</T>
            <T style={{ fontFamily: F.teks7, fontSize: 15, color: W.redup }}>{d.bulanTahun}</T>
            <View style={{ alignSelf: 'flex-start', backgroundColor: W.stabilo, borderRadius: 10, paddingVertical: 5, paddingHorizontal: 12 }}>
              <T style={{ fontFamily: F.ramping9, fontSize: 30, lineHeight: 32 }}>{d.jam}</T>
            </View>
          </View>
        </View>
        <View style={{ marginTop: 26, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: W.garis }}>
          <View style={{ position: 'absolute', left: -14, top: -15, width: 28, height: 28, borderRadius: 14, backgroundColor: W.ungu }} />
          <View style={{ position: 'absolute', right: -14, top: -15, width: 28, height: 28, borderRadius: 14, backgroundColor: W.ungu }} />
        </View>
        <View style={{ paddingTop: 22, paddingHorizontal: 28, gap: 12 }}>
          <T numberOfLines={3} style={{ fontFamily: F.agakLebar9, fontSize: 30, lineHeight: 32, letterSpacing: -0.8 }}>
            {d.judul}
          </T>
          {d.lokasi ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ikon nama="pin" ukuran={18} warna={W.ungu} tebal={2.4} />
              <T numberOfLines={1} style={{ fontFamily: F.teks7, fontSize: 16, flexShrink: 1 }}>
                {d.lokasi}
              </T>
            </View>
          ) : null}
        </View>
        <View style={{ marginTop: 'auto', paddingHorizontal: 28, paddingBottom: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
            {d.wajah.length ? <TumpukanWajah nama={d.wajah} maks={4} ukuran={34} tepi={W.putih} /> : null}
            <T style={{ fontFamily: F.teks8, fontSize: 14 }}>{d.ringkas}</T>
          </View>
          <T style={{ fontFamily: F.mono6, fontSize: 12, color: W.redup }}>{d.tautan}</T>
        </View>
      </View>
    </View>
  );
});
