import {
  BULAN_PANJANG,
  HARI_PANJANG,
  hariKe,
  labelJam,
  pecahSlot,
  tglAngka,
  type DetailAcara,
} from '@shared';
import { tautanPendek } from './konfig';

export interface DataKartu {
  angka: string;
  hari: string;
  bulanTahun: string;
  jam: string;
  judul: string;
  lokasi: string | null;
  wajah: string[];
  ringkas: string;
  tautan: string;
}

export function dataKartu(d: DetailAcara): DataKartu | null {
  const a = d.acara;
  if (!a.waktu_final) return null;
  const { tanggal } = pecahSlot(a.waktu_final);
  const datang = d.peserta.filter((p) => p.status_hadir === 'datang');
  const mungkin = d.peserta.filter((p) => p.status_hadir === 'mungkin');
  const bagian = [datang.length ? `${datang.length} datang` : '', mungkin.length ? `${mungkin.length} mungkin` : ''].filter(Boolean);
  return {
    angka: String(tglAngka(tanggal)),
    hari: HARI_PANJANG[hariKe(tanggal)],
    bulanTahun: BULAN_PANJANG[Number(tanggal.slice(5, 7)) - 1] + ' ' + tanggal.slice(0, 4),
    jam: labelJam(a.waktu_final, a.durasi_menit, a.menit_mulai),
    judul: a.judul,
    lokasi: a.lokasi,
    wajah: [...datang, ...mungkin].map((p) => p.nama),
    ringkas: bagian.join(' · ') || 'Ayo isi kehadiranmu',
    tautan: tautanPendek(a.kode),
  };
}
