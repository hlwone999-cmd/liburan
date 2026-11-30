import { Platform } from 'react-native';

const env = process.env;

function apiDefault(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    // Saat dikembangkan dengan `expo start --web` (port 8081) arahkan ke wrangler dev.
    if (window.location.port === '8081') return 'http://' + window.location.hostname + ':8787';
    return window.location.origin;
  }
  return 'https://jadiin.app';
}

export const API_URL = (env.EXPO_PUBLIC_API_URL || apiDefault()).replace(/\/$/, '');
export const WEB_URL = (env.EXPO_PUBLIC_WEB_URL || 'https://jadiin.app').replace(/\/$/, '');
export const PLAY_URL = env.EXPO_PUBLIC_PLAY_URL || 'https://play.google.com/store/apps/details?id=app.jadiin';
export const APPSTORE_URL = env.EXPO_PUBLIC_APPSTORE_URL || 'https://apps.apple.com/app/jadiin';

export const tautanAcara = (kode: string) => WEB_URL + '/a/' + kode.toLowerCase();
export const tautanPendek = (kode: string) => WEB_URL.replace(/^https?:\/\//, '') + '/a/' + kode.toLowerCase();

export function tautanToko() {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent)) return APPSTORE_URL;
  return PLAY_URL;
}
