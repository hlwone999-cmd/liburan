import type { RefObject } from 'react';
import type { RefKartu } from '../components/kartu';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import type { DataKartu } from './dataKartu';

/** HP: ambil tangkapan tampilan kartu → PNG 1080×1350 → menu bagikan bawaan. */
export async function bagikanKartu(ref: RefObject<RefKartu | null>, _d: DataKartu): Promise<'dibagikan' | 'diunduh'> {
  if (!ref.current) throw new Error('Kartu belum siap');
  const uri = await captureRef(ref, { format: 'png', width: 1080, height: 1350, result: 'tmpfile' });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Bagikan kartu undangan', UTI: 'public.png' });
  return 'dibagikan';
}

export const simpanKartu = bagikanKartu;
export const pratinjauWeb = async (_d: DataKartu): Promise<string | null> => null;
