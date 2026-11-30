/**
 * Pengingat TANPA SERVER PUSH (khusus aplikasi HP).
 *
 * - H-1 dan 2 jam sebelum acara: notifikasi lokal yang dijadwalkan di HP saat aplikasi
 *   tahu waktu acara sudah dikunci.
 * - "Waktu dikunci", "X baru mengisi", dan "Ingatkan yang belum isi": tugas latar belakang
 *   (expo-background-task, ±15 menit sekali) membaca relay lalu memunculkan notifikasi lokal.
 *   Pengecekan yang sama juga jalan setiap aplikasi dibuka.
 *
 * Izin diminta lewat lembar penjelasan, tidak pernah saat aplikasi pertama dibuka.
 */
import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { router } from 'expo-router';
import { HARI_SINGKAT, hariKe, labelJam, namaZona, pecahSlot, slotKeUtc, tglAngka, namaBulan, type DetailAcara } from '@shared';
import { api } from './api';
import { semuaIkatan } from './identitas';
import { baca, tulis } from './simpan';

export const pushDidukung = true;
const TUGAS = 'jadiin-sinkron';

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

// ---------- sinkronisasi ----------

interface Jejak {
  status: string;
  waktu_final: string | null;
  isi: string[];
  diingatkan: boolean;
  dijadwalkan: string | null;
}

const kunciJejak = (kode: string) => 'jadiin_jejak_' + kode;

async function kabari(judul: string, isi: string, data: Record<string, string>) {
  await Notifications.scheduleNotificationAsync({ content: { title: judul, body: isi, data, sound: 'default' }, trigger: null });
}

async function jadwalkan(d: DetailAcara) {
  const a = d.acara;
  const kode = a.kode;
  for (const id of ['h1', 'j2']) await Notifications.cancelScheduledNotificationAsync(`jadiin-${kode}-${id}`).catch(() => undefined);
  if (a.status !== 'terkunci' || !a.waktu_final) return;
  if (d.saya?.status_hadir === 'belum_bisa') return;
  const mulai = new Date(slotKeUtc(a.waktu_final, a.zona_menit, a.menit_mulai)).getTime();
  const isi = `${labelJam(a.waktu_final, a.durasi_menit, a.menit_mulai)} ${namaZona(a.zona_menit)}${a.lokasi ? ' · ' + a.lokasi : ''}`;
  const rencana = [
    { id: 'h1', t: mulai - 24 * 3600000, judul: `Besok: ${a.judul}` },
    { id: 'j2', t: mulai - 2 * 3600000, judul: `2 jam lagi: ${a.judul}` },
  ];
  for (const r of rencana) {
    if (r.t <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `jadiin-${kode}-${r.id}`,
      content: { title: r.judul, body: isi, data: { kode, layar: 'siapa' }, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(r.t), channelId: 'pengingat' },
    });
  }
}

let berjalan = false;

/** Cek semua acara di perangkat ini, munculkan notifikasi untuk perubahan baru. */
export async function sinkron(): Promise<void> {
  if (berjalan || (await statusIzin()) !== 'diizinkan') return;
  berjalan = true;
  try {
    for (const ik of await semuaIkatan()) {
      let d: DetailAcara;
      try {
        d = await api.detail(ik.kode, ik);
      } catch {
        continue;
      }
      const a = d.acara;
      const data = { kode: a.kode };
      const lama: Jejak | null = JSON.parse((await baca(kunciJejak(a.kode))) || 'null');
      const isi = d.peserta.filter((p) => p.sudah_isi).map((p) => p.id);
      const baru: Jejak = {
        status: a.status,
        waktu_final: a.waktu_final,
        isi,
        diingatkan: d.sudah_diingatkan,
        dijadwalkan: lama?.dijadwalkan ?? null,
      };
      if (lama) {
        if (a.status === 'terkunci' && a.waktu_final && lama.waktu_final !== a.waktu_final && !d.pengelola) {
          const t = pecahSlot(a.waktu_final).tanggal;
          await kabari(`Jadi! ${a.judul}`, `${HARI_SINGKAT[hariKe(t)]} ${tglAngka(t)} ${namaBulan(t)} · ${labelJam(a.waktu_final, a.durasi_menit, a.menit_mulai)} ${namaZona(a.zona_menit)}`, {
            ...data,
            layar: 'siapa',
          });
        }
        if (d.pengelola) {
          const pendatang = d.peserta.filter((p) => p.sudah_isi && !p.pembuat && !lama.isi.includes(p.id));
          if (pendatang.length === 1) await kabari(a.judul, `${pendatang[0].nama} baru mengisi jam kosong.`, { ...data, layar: 'siapa' });
          else if (pendatang.length > 1)
            await kabari(a.judul, `${pendatang.map((p) => p.nama).join(', ')} baru mengisi jam kosong.`, { ...data, layar: 'siapa' });
        }
        if (d.sudah_diingatkan && !lama.diingatkan && d.saya && !d.saya.status_hadir) {
          await kabari(a.judul, `${a.pembuat_nama} menunggu jam kosongmu. Cuma 10 detik!`, { ...data, layar: 'isi' });
        }
      }
      const tandaJadwal = `${a.status}|${a.waktu_final}|${d.saya?.status_hadir}`;
      if (tandaJadwal !== baru.dijadwalkan) {
        await jadwalkan(d);
        baru.dijadwalkan = tandaJadwal;
      }
      await tulis(kunciJejak(a.kode), JSON.stringify(baru));
    }
  } finally {
    berjalan = false;
  }
}

TaskManager.defineTask(TUGAS, async () => {
  try {
    await sinkron();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

async function daftarkanTugas() {
  try {
    if (!(await TaskManager.isTaskRegisteredAsync(TUGAS))) await BackgroundTask.registerTaskAsync(TUGAS, { minimumInterval: 15 });
  } catch (e) {
    console.warn('Tugas latar belakang tidak tersedia', e);
  }
}

/** Minta izin, nyalakan pengecekan latar belakang, lalu sinkron sekali. */
export async function aktifkanPengingat(): Promise<boolean> {
  await tandaiDitawari();
  await Notifications.setNotificationChannelAsync('pengingat', {
    name: 'Pengingat acara',
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: '#4B3BE6',
  }).catch(() => undefined);
  const r = await Notifications.requestPermissionsAsync();
  if (!r.granted) return false;
  await daftarkanTugas();
  sinkron().catch(() => undefined);
  return true;
}

/** Dipanggil setelah bergabung/membuat acara: catat jejak awal agar tidak ada notifikasi palsu. */
export async function daftarkanBilaDiizinkan(_kode: string) {
  if ((await statusIzin()) === 'diizinkan') sinkron().catch(() => undefined);
}

/** Ketuk notifikasi → buka layar acara; sinkron setiap aplikasi kembali dibuka. */
export function dengarkanKetukan() {
  const buka = (data: unknown) => {
    const d = data as { kode?: string; layar?: string } | undefined;
    if (d?.kode) router.push(`/a/${d.kode.toLowerCase()}/${d.layar === 'isi' ? 'isi' : 'siapa'}`);
  };
  const awal = Notifications.getLastNotificationResponse();
  if (awal) buka(awal.notification.request.content.data);
  const sub = Notifications.addNotificationResponseReceivedListener((r) => buka(r.notification.request.content.data));
  statusIzin().then((s) => {
    if (s === 'diizinkan') {
      daftarkanTugas();
      sinkron().catch(() => undefined);
    }
  });
  const app = AppState.addEventListener('change', (s) => {
    if (s === 'active') sinkron().catch(() => undefined);
  });
  return () => {
    sub.remove();
    app.remove();
  };
}
