import React, { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import {
  HARI_PENDEK,
  hariKe,
  jamLabel,
  kunciSlot,
  namaBulan,
  slotDalamJendela,
  tanggalMerah,
  tglAngka,
} from '@shared';
import { F, W } from '@/lib/tema';
import { T } from './ui';

const LABEL = 38;
const CELAH = 4;

/** Bagi rentang hari menjadi halaman berisi maksimal 7 hari. */
export function halamanHari(hari: string[]): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < hari.length; i += 7) out.push(hari.slice(i, i + 7));
  return out;
}

export function PemilihMinggu({ halaman, aktif, ubah }: { halaman: string[][]; aktif: number; ubah: (i: number) => void }) {
  if (halaman.length < 2) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingBottom: 10 }}>
      {halaman.map((h, i) => {
        const on = i === aktif;
        const a = h[0];
        const b = h[h.length - 1];
        return (
          <Pressable
            key={i}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => ubah(i)}
            style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, justifyContent: 'center', backgroundColor: on ? W.tinta : W.putih }}
          >
            <T style={{ fontFamily: F.teks7, fontSize: 12.5, color: on ? W.putih : W.tinta }}>
              {tglAngka(a)}
              {a.slice(5, 7) !== b.slice(5, 7) ? ' ' + namaBulan(a) : ''}–{tglAngka(b)} {namaBulan(b)}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

function KepalaHari({ hari }: { hari: string[] }) {
  return (
    <View style={{ flexDirection: 'row', paddingBottom: 8 }}>
      <View style={{ width: LABEL }} />
      {Array.from({ length: 7 }, (_, i) => {
        const t = hari[i];
        if (!t) return <View key={i} style={{ flex: 1, marginLeft: CELAH }} />;
        const c = tanggalMerah(t) ? W.merah : W.tinta;
        return (
          <View key={i} style={{ flex: 1, marginLeft: CELAH, alignItems: 'center', gap: 1 }}>
            <T style={{ fontFamily: F.teks8, fontSize: 9.5, letterSpacing: 0.5, color: c }}>{HARI_PENDEK[hariKe(t)]}</T>
            <T style={{ fontFamily: F.ramping9, fontSize: 21, lineHeight: 22, color: c }}>{tglAngka(t)}</T>
          </View>
        );
      })}
    </View>
  );
}

/** Bentuk "coretan stabilo": sel berurutan menyatu tanpa celah dan tanpa sudut. */
function bentuk(on: boolean, atas: boolean, bawah: boolean, rDasar: number) {
  return {
    top: atas ? 0 : 2,
    bottom: bawah ? 0 : 2,
    borderTopLeftRadius: on && atas ? 0 : on ? 11 : rDasar,
    borderTopRightRadius: on && atas ? 0 : on ? 11 : rDasar,
    borderBottomLeftRadius: on && bawah ? 0 : on ? 11 : rDasar,
    borderBottomRightRadius: on && bawah ? 0 : on ? 11 : rDasar,
  };
}

// ---------- tandai jam kosong (geser jari) ----------

export function GridTandai({
  hari,
  jamMulai,
  jamSelesai,
  terpilih,
  ubah,
  tinggiBaris = 33,
  nonaktif,
  menit = 0,
}: {
  hari: string[];
  jamMulai: number;
  jamSelesai: number;
  menit?: number;
  terpilih: Set<string>;
  ubah: (s: Set<string>) => void;
  tinggiBaris?: number;
  nonaktif?: boolean;
}) {
  const lebar = useRef(0);
  const mode = useRef<boolean | null>(null);
  const terakhir = useRef<{ c: number; r: number } | null>(null);
  const kerja = useRef<Set<string>>(terpilih);
  kerja.current = mode.current === null ? terpilih : kerja.current;
  const baris = jamSelesai - jamMulai;

  const sel = (x: number, y: number) => {
    const w = (lebar.current - LABEL - CELAH * 7) / 7;
    const c = Math.floor((x - LABEL - CELAH) / (w + CELAH));
    const r = Math.floor(y / tinggiBaris);
    if (c < 0 || c >= hari.length || r < 0 || r >= baris) return null;
    return { c, r };
  };
  const pasang = (c: number, r: number) => kerja.current[mode.current ? 'add' : 'delete'](kunciSlot(hari[c], jamMulai + r));

  const mulai = (e: GestureResponderEvent) => {
    const p = sel(e.nativeEvent.locationX, e.nativeEvent.locationY);
    if (!p) return;
    const k = kunciSlot(hari[p.c], jamMulai + p.r);
    mode.current = !terpilih.has(k);
    kerja.current = new Set(terpilih);
    pasang(p.c, p.r);
    terakhir.current = p;
    ubah(new Set(kerja.current));
  };
  const gerak = (e: GestureResponderEvent) => {
    if (mode.current === null) return;
    const p = sel(e.nativeEvent.locationX, e.nativeEvent.locationY);
    if (!p) return;
    const t = terakhir.current;
    if (t && t.c === p.c && t.r === p.r) return;
    // Isi sel yang terlewat saat jari bergerak cepat di kolom yang sama.
    if (t && t.c === p.c) for (let r = Math.min(t.r, p.r); r <= Math.max(t.r, p.r); r++) pasang(p.c, r);
    else pasang(p.c, p.r);
    terakhir.current = p;
    ubah(new Set(kerja.current));
  };
  const selesai = () => {
    mode.current = null;
    terakhir.current = null;
  };

  return (
    <View>
      <KepalaHari hari={hari} />
      <View
        onLayout={(e: LayoutChangeEvent) => (lebar.current = e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => !nonaktif}
        onMoveShouldSetResponder={() => !nonaktif}
        onResponderTerminationRequest={() => false}
        onResponderGrant={mulai}
        onResponderMove={gerak}
        onResponderRelease={selesai}
        onResponderTerminate={selesai}
        accessibilityLabel="Kalender jam kosong. Ketuk atau geser untuk menandai jam kamu bisa."
        style={[{ opacity: nonaktif ? 0.55 : 1 }, Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'pointer', userSelect: 'none' } as object) : null]}
      >
        <View pointerEvents="none">
          {Array.from({ length: baris }, (_, r) => {
            const jam = jamMulai + r;
            return (
              <View key={r} style={{ flexDirection: 'row', height: tinggiBaris }}>
                <T style={{ width: LABEL, paddingRight: 4, textAlign: 'right', alignSelf: 'center', fontFamily: F.mono5, fontSize: 10.5, color: W.redup }}>
                  {jamLabel(jam, menit)}
                </T>
                {Array.from({ length: 7 }, (_, c) => {
                  const t = hari[c];
                  if (!t) return <View key={c} style={{ flex: 1, marginLeft: CELAH }} />;
                  const on = terpilih.has(kunciSlot(t, jam));
                  const atas = on && terpilih.has(kunciSlot(t, jam - 1)) && r > 0;
                  const bawah = on && terpilih.has(kunciSlot(t, jam + 1)) && r < baris - 1;
                  return (
                    <View key={c} style={{ flex: 1, marginLeft: CELAH }}>
                      <View style={[{ position: 'absolute', left: 0, right: 0, backgroundColor: on ? W.stabilo : W.latar }, bentuk(on, atas, bawah, 8)]} />
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

// ---------- heatmap hasil ----------

export function warnaPanas(v: number, total: number): [string, string] {
  if (v <= 0 || total <= 0) return [W.latar, W.redup];
  if (v >= total) return [W.stabilo, W.tinta];
  const r = v / total;
  if (r >= 0.75) return [W.ungu, W.putih];
  if (r >= 0.5) return [W.lila3, W.tinta];
  if (r >= 0.25) return [W.lila2, W.tinta];
  return [W.lila, W.ungu];
}

export function GridPanas({
  hari,
  jamMulai,
  jamSelesai,
  hitungan,
  total,
  durasiMenit,
  pilihan,
  pilih,
  tinggiBaris = 29,
  menit = 0,
}: {
  hari: string[];
  jamMulai: number;
  jamSelesai: number;
  menit?: number;
  hitungan: Record<string, number>;
  total: number;
  durasiMenit: number;
  /** Kunci slot awal jendela yang sedang disorot. */
  pilihan: string | null;
  pilih?: (k: string) => void;
  tinggiBaris?: number;
}) {
  const baris = jamSelesai - jamMulai;
  const sorot = useMemo(() => new Set(pilihan ? slotDalamJendela(pilihan, durasiMenit) : []), [pilihan, durasiMenit]);
  const penuh = (k: string) => total > 0 && (hitungan[k] || 0) >= total;
  return (
    <View>
      <KepalaHari hari={hari} />
      {Array.from({ length: baris }, (_, r) => {
        const jam = jamMulai + r;
        return (
          <View key={r} style={{ flexDirection: 'row', height: tinggiBaris }}>
            <T style={{ width: LABEL, paddingRight: 4, textAlign: 'right', alignSelf: 'center', fontFamily: F.mono5, fontSize: 10.5, color: W.redup }}>
              {jamLabel(jam, menit)}
            </T>
            {Array.from({ length: 7 }, (_, c) => {
              const t = hari[c];
              if (!t) return <View key={c} style={{ flex: 1, marginLeft: CELAH }} />;
              const k = kunciSlot(t, jam);
              const v = hitungan[k] || 0;
              const [bg, fg] = warnaPanas(v, total);
              const on = penuh(k);
              const atas = on && penuh(kunciSlot(t, jam - 1)) && r > 0;
              const bawah = on && penuh(kunciSlot(t, jam + 1)) && r < baris - 1;
              const s = sorot.has(k);
              const sAtas = s && sorot.has(kunciSlot(t, jam - 1));
              const sBawah = s && sorot.has(kunciSlot(t, jam + 1));
              const label = `${HARI_PENDEK[hariKe(t)]} ${tglAngka(t)}, ${jamLabel(jam, menit)}: ${v} dari ${total} bisa`;
              const isi = (
                <>
                  <View
                    style={[
                      { position: 'absolute', left: 0, right: 0, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' },
                      bentuk(on, atas, bawah, 7),
                    ]}
                  >
                    <T style={{ fontFamily: F.mono6, fontSize: 10.5, color: fg }}>{v === 0 ? '' : v}</T>
                  </View>
                  {s ? (
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        left: -2,
                        right: -2,
                        top: sAtas ? 0 : 0,
                        bottom: sBawah ? 0 : 0,
                        borderColor: W.tinta,
                        borderLeftWidth: 2.5,
                        borderRightWidth: 2.5,
                        borderTopWidth: sAtas ? 0 : 2.5,
                        borderBottomWidth: sBawah ? 0 : 2.5,
                        borderTopLeftRadius: sAtas ? 0 : 10,
                        borderTopRightRadius: sAtas ? 0 : 10,
                        borderBottomLeftRadius: sBawah ? 0 : 10,
                        borderBottomRightRadius: sBawah ? 0 : 10,
                      }}
                    />
                  ) : null}
                </>
              );
              return pilih ? (
                <Pressable key={c} accessibilityRole="button" accessibilityLabel={label + '. Ketuk untuk memilih jam mulai.'} onPress={() => pilih(k)} style={{ flex: 1, marginLeft: CELAH }}>
                  {isi}
                </Pressable>
              ) : (
                <View key={c} accessible accessibilityLabel={label} style={{ flex: 1, marginLeft: CELAH }}>
                  {isi}
                </View>
              );
            })}
          </View>
        );
      })}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingTop: 10, paddingLeft: 42, flexWrap: 'wrap' }}>
        <T style={{ fontFamily: F.teks6, fontSize: 10.5, color: W.redup }}>Sedikit</T>
        {[W.lila, W.lila2, W.lila3, W.ungu].map((c) => (
          <View key={c} style={{ width: 16, height: 10, borderRadius: 3, backgroundColor: c }} />
        ))}
        <T style={{ fontFamily: F.teks6, fontSize: 10.5, color: W.redup }}>Banyak</T>
        <View style={{ width: 16, height: 10, borderRadius: 5, backgroundColor: W.stabilo, marginLeft: 8 }} />
        <T style={{ fontFamily: F.teks6, fontSize: 10.5, color: W.redup }}>Semua bisa</T>
      </View>
    </View>
  );
}
