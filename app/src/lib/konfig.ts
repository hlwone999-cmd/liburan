import { Platform } from 'react-native';

const env = process.env;

/** Halaman tautan untuk peserta tanpa aplikasi — di-host gratis di GitHub Pages. */
export const WEB_URL = (env.EXPO_PUBLIC_WEB_URL || 'https://hlwone999-cmd.github.io/liburan').replace(/\/$/, '');
/** APK terbaru hasil GitHub Actions. */
export const APK_URL = env.EXPO_PUBLIC_APK_URL || 'https://github.com/hlwone999-cmd/liburan/releases/download/apk-terbaru/jadiin.apk';

export const tautanAcara = (kode: string) => WEB_URL + '/a/' + kode.toLowerCase();
export const tautanPendek = (kode: string) => WEB_URL.replace(/^https?:\/\//, '') + '/a/' + kode.toLowerCase();
export const tautanAplikasi = (kode: string) => 'jadiin://a/' + kode.toLowerCase();

/** Tautan pasang aplikasi; null di iPhone (aplikasi iPhone belum tersedia gratis). */
export function tautanToko(): string | null {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent)) return null;
  return APK_URL;
}
