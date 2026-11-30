import { Linking, Platform, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { labelRentang, type AcaraPublik } from '@shared';
import { tautanAcara } from './konfig';

export function teksUndangan(a: Pick<AcaraPublik, 'judul' | 'kode' | 'tanggal_mulai' | 'tanggal_selesai' | 'lokasi'>, pembuat?: string) {
  return [
    `${pembuat ? pembuat + ' ngajak kumpul' : 'Yuk kumpul'}: *${a.judul}*`,
    `Pilih jam kosongmu (${labelRentang(a.tanggal_mulai, a.tanggal_selesai)})${a.lokasi ? ' · ' + a.lokasi : ''}`,
    '',
    `👉 ${tautanAcara(a.kode)}`,
    `Kode: ${a.kode} · cukup ketik nama, tanpa daftar.`,
  ].join('\n');
}

/** Bagikan teks ke WhatsApp dalam satu ketukan; jatuh ke menu bagikan sistem bila WA tidak ada. */
export async function bagikanKeWhatsApp(teks: string) {
  const enc = encodeURIComponent(teks);
  if (Platform.OS === 'web') {
    window.open('https://wa.me/?text=' + enc, '_blank', 'noopener');
    return;
  }
  try {
    const url = 'whatsapp://send?text=' + enc;
    if (await Linking.canOpenURL(url)) return void (await Linking.openURL(url));
  } catch {
    // lanjut ke menu bagikan bawaan
  }
  await Share.share({ message: teks });
}

export async function bagikanSistem(teks: string) {
  if (Platform.OS === 'web') {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ text: teks });
        return true;
      } catch {
        return false;
      }
    }
    return bagikanKeWhatsApp(teks).then(() => true);
  }
  await Share.share({ message: teks });
  return true;
}

export const salin = (teks: string) => Clipboard.setStringAsync(teks);
