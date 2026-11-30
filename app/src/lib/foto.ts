/** Memilih & mengecilkan foto (poster/menu) di perangkat sebelum dienkripsi & diunggah ke relay. */
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export interface FotoLokal {
  uri: string;
  base64: string;
  w: number;
  h: number;
}

export const MAKS_FOTO = 4;
const SISI_MAKS = 1280;

export async function pilihFoto(sisa: number): Promise<FotoLokal[]> {
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: sisa > 1,
    selectionLimit: sisa,
    quality: 1,
  });
  if (r.canceled) return [];
  const out: FotoLokal[] = [];
  for (const a of r.assets.slice(0, sisa)) {
    const besar = Math.max(a.width || SISI_MAKS, a.height || SISI_MAKS);
    const ctx = ImageManipulator.manipulate(a.uri);
    if (besar > SISI_MAKS) {
      if ((a.width || 0) >= (a.height || 0)) ctx.resize({ width: SISI_MAKS });
      else ctx.resize({ height: SISI_MAKS });
    }
    const img = await ctx.renderAsync();
    const hasil = await img.saveAsync({ base64: true, compress: 0.62, format: SaveFormat.JPEG });
    if (hasil.base64) out.push({ uri: hasil.uri, base64: hasil.base64.replace(/^data:image\/\w+;base64,/, ''), w: hasil.width, h: hasil.height });
  }
  return out;
}
