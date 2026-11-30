/**
 * Pengingat push (hanya aplikasi HP). Izin diminta lewat lembar penjelasan,
 * tidak pernah saat aplikasi pertama dibuka.
 */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { api } from './api';
import { ambilIkatan, semuaIkatan, simpanIkatan } from './identitas';
import { baca, tulis } from './simpan';

export const pushDidukung = true;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function statusIzin(): Promise<'diizinkan' | 'ditolak' | 'belum'> {
  const s = await Notifications.getPermissionsAsync();
  if (s.granted) return 'diizinkan';
  return s.canAskAgain ? 'belum' : 'ditolak';
}

export const sudahDitawari = async () => (await baca('jadiin_notif_ditawari')) === '1';
export const tandaiDitawari = () => tulis('jadiin_notif_ditawari', '1');

async function tokenPerangkat(): Promise<string | null> {
  const ada = await baca('jadiin_push_token');
  if (ada) return ada;
  if (!Device.isDevice) return null;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('pengingat', {
      name: 'Pengingat acara',
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: '#4B3BE6',
    });
  }
  const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
  try {
    const t = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await tulis('jadiin_push_token', t.data);
    return t.data;
  } catch (e) {
    console.warn('Gagal mengambil token push', e);
    return null;
  }
}

async function daftarkanKe(kode: string, token: string) {
  const i = await ambilIkatan(kode);
  if (!i?.akses || i.pushTerdaftar) return;
  await api.push(kode, i, token, Platform.OS === 'ios' ? 'ios' : 'android');
  await simpanIkatan(kode, { pushTerdaftar: true });
}

/** Minta izin lalu daftarkan token ke semua acara yang diikuti perangkat ini. */
export async function aktifkanPengingat(): Promise<boolean> {
  await tandaiDitawari();
  const r = await Notifications.requestPermissionsAsync();
  if (!r.granted) return false;
  const token = await tokenPerangkat();
  if (!token) return false;
  for (const i of await semuaIkatan()) await daftarkanKe(i.kode, token).catch(() => undefined);
  return true;
}

/** Dipanggil setelah bergabung: aktif otomatis bila izin sudah pernah diberikan. */
export async function daftarkanBilaDiizinkan(kode: string) {
  if ((await statusIzin()) !== 'diizinkan') return;
  const token = await tokenPerangkat();
  if (token) await daftarkanKe(kode, token).catch(() => undefined);
}

/** Ketuk notifikasi → buka layar acara terkait. */
export function dengarkanKetukan() {
  const buka = (data: unknown) => {
    const d = data as { kode?: string; layar?: string } | undefined;
    if (d?.kode) router.push(`/a/${d.kode.toLowerCase()}/${d.layar === 'isi' ? 'isi' : 'siapa'}`);
  };
  const awal = Notifications.getLastNotificationResponse();
  if (awal) buka(awal.notification.request.content.data);
  const sub = Notifications.addNotificationResponseReceivedListener((r) => buka(r.notification.request.content.data));
  return () => sub.remove();
}
