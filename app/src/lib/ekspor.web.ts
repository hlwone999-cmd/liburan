/**
 * Browser: kartu digambar langsung dengan HTML5 Canvas berukuran 1080×1350
 * (tata letak sama dengan components/kartu.tsx, semua ukuran ×2).
 */
import type { RefObject } from 'react';
import type { RefKartu } from '../components/kartu';
import { PALET_AVATAR, W, F } from './tema';
import { inisial } from '@shared';
import type { DataKartu } from './dataKartu';

const LB = 1080;
const TG = 1350;

function bulat(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bungkus(ctx: CanvasRenderingContext2D, teks: string, maks: number, batasBaris: number): string[] {
  const kata = teks.split(/\s+/);
  const baris: string[] = [];
  let kini = '';
  for (const k of kata) {
    const coba = kini ? kini + ' ' + k : k;
    if (ctx.measureText(coba).width > maks && kini) {
      baris.push(kini);
      kini = k;
    } else kini = coba;
  }
  if (kini) baris.push(kini);
  if (baris.length > batasBaris) {
    const sisa = baris.slice(0, batasBaris);
    let akhir = sisa[batasBaris - 1];
    while (ctx.measureText(akhir + '…').width > maks && akhir.length) akhir = akhir.slice(0, -1);
    sisa[batasBaris - 1] = akhir.trimEnd() + '…';
    return sisa;
  }
  return baris;
}

const huruf = (ukuran: number, keluarga: string) => `${ukuran}px "${keluarga}"`;

function spasi(ctx: CanvasRenderingContext2D, px: number) {
  // letterSpacing didukung Chrome/Safari modern; abaikan bila tidak ada.
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = px + 'px';
}

async function siapkanFont() {
  const fam = [F.teks7, F.teks8, F.mono6, F.lebar9, F.agakLebar9, F.ramping9, F.sempit9];
  try {
    await Promise.all(fam.map((f) => document.fonts.load(huruf(40, f), 'jadiin 0123456789')));
  } catch {
    // tetap gambar dengan font cadangan
  }
}

export async function gambarKartu(d: DataKartu): Promise<HTMLCanvasElement> {
  await siapkanFont();
  const cv = document.createElement('canvas');
  cv.width = LB;
  cv.height = TG;
  const ctx = cv.getContext('2d')!;
  ctx.textBaseline = 'alphabetic';

  // Latar ungu bertitik.
  ctx.fillStyle = W.ungu;
  ctx.fillRect(0, 0, LB, TG);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  for (let y = 22; y < TG; y += 44) for (let x = 22; x < LB; x += 44) {
    ctx.beginPath();
    ctx.arc(x, y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Baris atas.
  spasi(ctx, 0);
  ctx.fillStyle = W.lilaTeks;
  ctx.font = huruf(28, F.teks7);
  ctx.fillText('Jadi kumpul, ya!', 60, 104);
  ctx.fillStyle = W.putih;
  ctx.font = huruf(40, F.lebar9);
  spasi(ctx, -0.8);
  ctx.textAlign = 'right';
  ctx.fillText('jadiin', LB - 60, 106);
  ctx.textAlign = 'left';

  // Kartu putih.
  const kx = 60, ky = 152, kw = LB - 120, kh = TG - 60 - ky;
  ctx.save();
  ctx.shadowColor = 'rgba(21,19,58,0.28)';
  ctx.shadowBlur = 100;
  ctx.shadowOffsetY = 48;
  ctx.fillStyle = W.putih;
  bulat(ctx, kx, ky, kw, kh, 60);
  ctx.fill();
  ctx.restore();

  // Angka tanggal besar.
  const px = kx + 56;
  ctx.fillStyle = W.ungu;
  ctx.font = huruf(400, F.sempit9);
  spasi(ctx, -12);
  const angkaY = ky + 52 + 300;
  ctx.fillText(d.angka, px, angkaY);
  const lebarAngka = ctx.measureText(d.angka).width;

  // Kolom hari / bulan / jam.
  const cx = px + lebarAngka + 30;
  spasi(ctx, -1);
  ctx.fillStyle = W.tinta;
  ctx.font = huruf(60, F.lebar9);
  ctx.fillText(d.hari, cx, angkaY - 196);
  spasi(ctx, 0);
  ctx.fillStyle = W.redup;
  ctx.font = huruf(30, F.teks7);
  ctx.fillText(d.bulanTahun, cx, angkaY - 128);
  ctx.font = huruf(60, F.ramping9);
  const lj = ctx.measureText(d.jam).width;
  ctx.fillStyle = W.stabilo;
  bulat(ctx, cx, angkaY - 92, lj + 48, 84, 20);
  ctx.fill();
  ctx.fillStyle = W.tinta;
  ctx.fillText(d.jam, cx + 24, angkaY - 28);

  // Garis sobekan + takik.
  const gy = angkaY + 60;
  ctx.strokeStyle = W.garis;
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.moveTo(kx + 30, gy);
  ctx.lineTo(kx + kw - 30, gy);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = W.ungu;
  for (const x of [kx, kx + kw]) {
    ctx.beginPath();
    ctx.arc(x, gy, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Judul acara.
  ctx.fillStyle = W.tinta;
  ctx.font = huruf(60, F.agakLebar9);
  spasi(ctx, -1.6);
  const baris = bungkus(ctx, d.judul, kw - 112, 3);
  let y = gy + 44 + 56;
  for (const b of baris) {
    ctx.fillText(b, px, y);
    y += 64;
  }

  // Lokasi.
  if (d.lokasi) {
    spasi(ctx, 0);
    y += 6;
    ctx.strokeStyle = W.ungu;
    ctx.lineWidth = 4.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const ix = px, iy = y - 30;
    ctx.save();
    ctx.translate(ix, iy);
    ctx.scale(1.5, 1.5);
    ctx.lineWidth = 3.2;
    ctx.stroke(new Path2D('M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z'));
    ctx.beginPath();
    ctx.arc(12, 10, 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = W.tinta;
    ctx.font = huruf(32, F.teks7);
    const lok = bungkus(ctx, d.lokasi, kw - 112 - 52, 1)[0];
    ctx.fillText(lok, px + 52, y);
  }

  // Baris bawah: wajah + ringkasan + tautan.
  const by = ky + kh - 48 - 34;
  let wx = px;
  const wajah = d.wajah.slice(0, 4);
  const sisa = d.wajah.length - wajah.length;
  const item = [...wajah.map((n, i) => ({ t: inisial(n), i })), ...(sisa > 0 ? [{ t: '+' + sisa, i: 4 }] : [])];
  for (const w of item) {
    const [bg, fg] = PALET_AVATAR[w.i % PALET_AVATAR.length];
    ctx.fillStyle = W.putih;
    ctx.beginPath();
    ctx.arc(wx + 34, by, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(wx + 34, by, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.font = huruf(22, F.teks8);
    ctx.textAlign = 'center';
    ctx.fillText(w.t, wx + 34, by + 8);
    ctx.textAlign = 'left';
    wx += 48;
  }
  if (item.length) wx += 40;
  ctx.fillStyle = W.tinta;
  ctx.font = huruf(28, F.teks8);
  ctx.fillText(d.ringkas, wx, by + 10);
  ctx.fillStyle = W.redup;
  ctx.font = huruf(24, F.mono6);
  ctx.textAlign = 'right';
  ctx.fillText(d.tautan, kx + kw - 56, by + 9);
  ctx.textAlign = 'left';
  return cv;
}

export async function pratinjauWeb(d: DataKartu): Promise<string | null> {
  return (await gambarKartu(d)).toDataURL('image/png');
}

const keBlob = (cv: HTMLCanvasElement) => new Promise<Blob>((ok, gagal) => cv.toBlob((b) => (b ? ok(b) : gagal(new Error('gagal'))), 'image/png'));

function unduh(blob: Blob, nama: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const namaFile = (d: DataKartu) => 'undangan-' + d.judul.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + '.png';

export async function bagikanKartu(_ref: RefObject<RefKartu | null>, d: DataKartu): Promise<'dibagikan' | 'diunduh'> {
  const blob = await keBlob(await gambarKartu(d));
  const file = new File([blob], namaFile(d), { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (x: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text: `${d.judul} — ${d.hari}, ${d.jam}` });
      return 'dibagikan';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'dibagikan';
    }
  }
  unduh(blob, namaFile(d));
  return 'diunduh';
}

export async function simpanKartu(_ref: RefObject<RefKartu | null>, d: DataKartu): Promise<'dibagikan' | 'diunduh'> {
  unduh(await keBlob(await gambarKartu(d)), namaFile(d));
  return 'diunduh';
}
