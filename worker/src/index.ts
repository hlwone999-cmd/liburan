import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1';
import { and, eq, inArray, isNull, lte, sql } from 'drizzle-orm';
import * as s from './schema';
import {
  MAKS_HARI,
  MAKS_PESERTA,
  STATUS_HADIR,
  daftarSlot,
  durasiJam,
  hariIni,
  jendelaValid,
  labelJam,
  labelRentang,
  normalKode,
  pecahSlot,
  selisihHari,
  slotKeUtc,
  tambahHari,
  validKode,
  validTanggal,
  HARI_PANJANG,
  hariKe,
  tglAngka,
  namaBulan,
  type AcaraPublik,
  type DetailAcara,
  type PesertaPublik,
  type RingkasanAcara,
  type StatusHadir,
} from '../../shared/src';
import { bersihkanTeks, chunk, hash, idBaru, kodeUndanganBaru, rahasiaBaru, sekarangIso, tambahJamIso } from './util';
import { kirimPush, type PesanPush } from './push';

export interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;
  /** Opsional: token akses Expo bila "enhanced push security" diaktifkan. */
  EXPO_ACCESS_TOKEN?: string;
  /** Alamat publik halaman tautan, mis. https://jadiin.app */
  WEB_URL?: string;
}

type Db = DrizzleD1Database<typeof s>;
type Ctx = Context<{ Bindings: Env }>;
type Acara = typeof s.events.$inferSelect;
type Peserta = typeof s.participants.$inferSelect;

const BARU_MS = 24 * 3600000;
const ARSIP_HARI = 30;

const app = new Hono<{ Bindings: Env }>();

app.use(
  '/api/*',
  cors({
    origin: '*',
    allowHeaders: ['content-type', 'x-akses', 'x-kelola'],
    allowMethods: ['GET', 'POST', 'PUT', 'OPTIONS'],
    maxAge: 86400,
  }),
);

app.onError((err, c) => {
  console.error(err);
  return c.json({ galat: 'Ada masalah di server. Coba lagi sebentar.' }, 500);
});

const db = (c: Ctx): Db => drizzle(c.env.DB, { schema: s });
const galat = (c: Ctx, pesan: string, kode: 400 | 403 | 404 | 409 | 410 | 413 = 400) => c.json({ galat: pesan }, kode);

async function bacaJson(c: Ctx): Promise<Record<string, unknown>> {
  try {
    const v = await c.req.json();
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function keAcaraPublik(e: Acara): AcaraPublik {
  let status = e.status;
  // Tandai selesai tanpa menunggu cron bila waktu acara sudah lewat.
  if (status === 'terkunci' && e.waktu_final_utc) {
    const akhir = new Date(e.waktu_final_utc).getTime() + e.durasi_menit * 60000;
    if (akhir < Date.now()) status = 'selesai';
  }
  return {
    kode: e.kode_undangan,
    judul: e.judul,
    lokasi: e.lokasi,
    tanggal_mulai: e.tanggal_mulai,
    tanggal_selesai: e.tanggal_selesai,
    durasi_menit: e.durasi_menit,
    jam_mulai: e.jam_mulai,
    jam_selesai: e.jam_selesai,
    zona_menit: e.zona_menit,
    status,
    waktu_final: e.waktu_final,
    pembuat_nama: e.pembuat_nama,
    dibuat_pada: e.dibuat_pada,
  };
}

async function cariAcara(d: Db, kodeMentah: string): Promise<Acara | null> {
  const kode = normalKode(kodeMentah);
  if (!validKode(kode)) return null;
  const e = await d.query.events.findFirst({ where: eq(s.events.kode_undangan, kode) });
  if (!e || e.kedaluwarsa_pada < sekarangIso()) return null;
  return e;
}

async function pesertaDariAkses(d: Db, e: Acara, akses: string | undefined): Promise<Peserta | null> {
  if (!akses || akses.length > 64) return null;
  const p = await d.query.participants.findFirst({ where: eq(s.participants.kode_akses, await hash(akses)) });
  return p && p.event_id === e.id ? p : null;
}

async function cekPengelola(e: Acara, kelola: string | undefined): Promise<boolean> {
  if (!kelola || kelola.length > 64) return false;
  return (await hash(kelola)) === e.kode_pengelola;
}

async function tokenPeserta(d: Db, idPeserta: string[]): Promise<{ token: string; participant_id: string }[]> {
  if (idPeserta.length === 0) return [];
  const out: { token: string; participant_id: string }[] = [];
  for (const bagian of chunk(idPeserta, 90)) {
    out.push(
      ...(await d
        .select({ token: s.pushTokens.token, participant_id: s.pushTokens.participant_id })
        .from(s.pushTokens)
        .where(inArray(s.pushTokens.participant_id, bagian))),
    );
  }
  return out;
}

async function kirimKe(c: { env: Env }, d: Db, idPeserta: string[], title: string, body: string, data: Record<string, unknown>) {
  const token = await tokenPeserta(d, idPeserta);
  const unik = [...new Set(token.map((t) => t.token))];
  const pesan: PesanPush[] = unik.map((to) => ({ to, title, body, data }));
  const hasil = await kirimPush(pesan, c.env.EXPO_ACCESS_TOKEN);
  if (hasil.tokenMati.length) {
    for (const bagian of chunk(hasil.tokenMati, 90)) await d.delete(s.pushTokens).where(inArray(s.pushTokens.token, bagian));
  }
  return { ...hasil, terkirim: unik.length };
}

async function detailAcara(d: Db, e: Acara, saya: Peserta | null, pengelola: boolean): Promise<DetailAcara> {
  const [peserta, baris, ingat, slotSaya] = await Promise.all([
    d.select().from(s.participants).where(eq(s.participants.event_id, e.id)).orderBy(s.participants.dibuat_pada),
    d
      .select({ kunci: s.timeSlots.kunci, n: sql<number>`count(*)` })
      .from(s.availability)
      .innerJoin(s.timeSlots, eq(s.timeSlots.id, s.availability.slot_id))
      .where(and(eq(s.timeSlots.event_id, e.id), eq(s.availability.bisa_hadir, 1)))
      .groupBy(s.timeSlots.kunci),
    d.query.reminders.findFirst({
      where: and(eq(s.reminders.event_id, e.id), eq(s.reminders.jenis, 'ingatkan_belum_isi')),
    }),
    saya
      ? d
          .select({ kunci: s.timeSlots.kunci })
          .from(s.availability)
          .innerJoin(s.timeSlots, eq(s.timeSlots.id, s.availability.slot_id))
          .where(and(eq(s.availability.participant_id, saya.id), eq(s.availability.bisa_hadir, 1)))
      : Promise.resolve([] as { kunci: string }[]),
  ]);
  const hitungan: Record<string, number> = {};
  for (const b of baris) hitungan[b.kunci] = Number(b.n);
  const batasBaru = new Date(Date.now() - BARU_MS).toISOString();
  const daftar: PesertaPublik[] = peserta.map((p) => ({
    id: p.id,
    nama: p.nama,
    status_hadir: p.status_hadir,
    sudah_isi: p.status_hadir !== null,
    baru: p.dibuat_pada > batasBaru && !p.pembuat,
    pembuat: !!p.pembuat,
    sumber: p.sumber,
  }));
  return {
    acara: keAcaraPublik(e),
    peserta: daftar,
    hitungan,
    terisi: daftar.filter((p) => p.sudah_isi && p.status_hadir !== 'belum_bisa').length,
    saya: saya ? { id: saya.id, nama: saya.nama, status_hadir: saya.status_hadir, slot: slotSaya.map((x) => x.kunci) } : null,
    pengelola,
    sudah_diingatkan: !!ingat,
  };
}

async function tambahPeserta(d: Db, e: Acara, nama: string, sumber: 'app' | 'browser', pembuat: boolean) {
  const akses = rahasiaBaru();
  const now = sekarangIso();
  const p = {
    id: idBaru(),
    event_id: e.id,
    nama,
    kode_akses: await hash(akses),
    status_hadir: null,
    sumber,
    pembuat: pembuat ? 1 : 0,
    terakhir_aktif: now,
    dibuat_pada: now,
  } satisfies typeof s.participants.$inferInsert;
  return { p, akses };
}

// ---------- buat acara ----------

app.post('/api/acara', async (c) => {
  const b = await bacaJson(c);
  const judul = bersihkanTeks(b.judul, 80);
  const nama = bersihkanTeks(b.nama, 40);
  const lokasi = bersihkanTeks(b.lokasi, 120);
  const zona = Number.isInteger(b.zona_menit) ? Math.max(-720, Math.min(840, b.zona_menit as number)) : 420;
  const durasi = Number(b.durasi_menit);
  const jamMulai = Number(b.jam_mulai ?? 10);
  const jamSelesai = Number(b.jam_selesai ?? 22);
  if (!judul) return galat(c, 'Nama acara wajib diisi.');
  if (!nama) return galat(c, 'Namamu wajib diisi.');
  if (!validTanggal(b.tanggal_mulai) || !validTanggal(b.tanggal_selesai)) return galat(c, 'Tanggal tidak valid.');
  const mulai = b.tanggal_mulai;
  const selesai = b.tanggal_selesai;
  const rentang = selisihHari(mulai, selesai);
  if (rentang < 0 || rentang >= MAKS_HARI) return galat(c, `Rentang tanggal 1–${MAKS_HARI} hari.`);
  if (selisihHari(hariIni(zona), mulai) < -1) return galat(c, 'Tanggal mulai sudah lewat.');
  if (![60, 120, 180, 240].includes(durasi)) return galat(c, 'Durasi harus 1–4 jam.');
  if (!Number.isInteger(jamMulai) || !Number.isInteger(jamSelesai) || jamMulai < 0 || jamSelesai > 24 || jamSelesai - jamMulai < durasiJam(durasi))
    return galat(c, 'Rentang jam tidak valid.');

  const d = db(c);
  const kelola = rahasiaBaru();
  const now = sekarangIso();
  let kode = '';
  for (let i = 0; i < 5; i++) {
    const coba = kodeUndanganBaru();
    const ada = await d.query.events.findFirst({ where: eq(s.events.kode_undangan, coba), columns: { id: true } });
    if (!ada) {
      kode = coba;
      break;
    }
  }
  if (!kode) return galat(c, 'Gagal membuat kode, coba lagi.', 409);

  const e: Acara = {
    id: idBaru(),
    judul,
    lokasi,
    tanggal_mulai: mulai,
    tanggal_selesai: selesai,
    durasi_menit: durasi,
    jam_mulai: jamMulai,
    jam_selesai: jamSelesai,
    zona_menit: zona,
    kode_undangan: kode,
    kode_pengelola: await hash(kelola),
    pembuat_nama: nama,
    status: 'pemilihan',
    waktu_final: null,
    waktu_final_utc: null,
    dibuat_pada: now,
    kedaluwarsa_pada: slotKeUtc(tambahHari(selesai, ARSIP_HARI + 1) + 'T00', zona),
  };
  const slot = daftarSlot(e).map((k) => {
    const m = slotKeUtc(k, zona);
    return { id: e.id + '_' + k, event_id: e.id, kunci: k, mulai: m, selesai: tambahJamIso(m, 1) };
  });
  const sumber = b.sumber === 'app' ? 'app' : 'browser';
  const { p, akses } = await tambahPeserta(d, e, nama, sumber, true);

  await d.batch([
    d.insert(s.events).values(e),
    ...chunk(slot, 18).map((x) => d.insert(s.timeSlots).values(x)),
    d.insert(s.participants).values(p),
  ]);

  return c.json({ kode, kode_pengelola: kelola, kode_akses: akses, peserta_id: p.id }, 201);
});

// ---------- ringkasan untuk "Acara saya" ----------

app.post('/api/ringkas', async (c) => {
  const b = await bacaJson(c);
  const kodeList = Array.isArray(b.kode) ? [...new Set(b.kode.map((k) => normalKode(String(k))).filter(validKode))].slice(0, 60) : [];
  if (kodeList.length === 0) return c.json({ acara: [] });
  const d = db(c);
  const ev = await d.select().from(s.events).where(inArray(s.events.kode_undangan, kodeList));
  const hidup = ev.filter((e) => e.kedaluwarsa_pada >= sekarangIso());
  if (hidup.length === 0) return c.json({ acara: [] });
  const ids = hidup.map((e) => e.id);
  const peserta = await d
    .select({
      event_id: s.participants.event_id,
      nama: s.participants.nama,
      status_hadir: s.participants.status_hadir,
      dibuat_pada: s.participants.dibuat_pada,
      pembuat: s.participants.pembuat,
    })
    .from(s.participants)
    .where(inArray(s.participants.event_id, ids));
  const batasBaru = new Date(Date.now() - BARU_MS).toISOString();
  const acara: RingkasanAcara[] = hidup.map((e) => {
    const ps = peserta.filter((p) => p.event_id === e.id);
    const baru = ps
      .filter((p) => !p.pembuat && p.dibuat_pada > batasBaru)
      .sort((x, y) => (x.dibuat_pada < y.dibuat_pada ? 1 : -1))[0];
    const pub = keAcaraPublik(e);
    return {
      kode: e.kode_undangan,
      judul: e.judul,
      lokasi: e.lokasi,
      tanggal_mulai: e.tanggal_mulai,
      tanggal_selesai: e.tanggal_selesai,
      status: pub.status,
      waktu_final: e.waktu_final,
      durasi_menit: e.durasi_menit,
      total: ps.length,
      terisi: ps.filter((p) => p.status_hadir !== null).length,
      datang: ps.filter((p) => p.status_hadir === 'datang').length,
      baru_gabung: baru?.nama ?? null,
    };
  });
  return c.json({ acara });
});

// ---------- detail ----------

app.get('/api/acara/:kode', async (c) => {
  const d = db(c);
  const e = await cariAcara(d, c.req.param('kode'));
  if (!e) return galat(c, 'Acara tidak ditemukan atau sudah diarsipkan.', 404);
  const [saya, pengelola] = await Promise.all([
    pesertaDariAkses(d, e, c.req.header('x-akses')),
    cekPengelola(e, c.req.header('x-kelola')),
  ]);
  if (saya) {
    c.executionCtx.waitUntil(
      d.update(s.participants).set({ terakhir_aktif: sekarangIso() }).where(eq(s.participants.id, saya.id)).then(() => undefined),
    );
  }
  c.header('cache-control', 'no-store');
  return c.json(await detailAcara(d, e, saya, pengelola));
});

// ---------- gabung ----------

app.post('/api/acara/:kode/peserta', async (c) => {
  const d = db(c);
  const e = await cariAcara(d, c.req.param('kode'));
  if (!e) return galat(c, 'Acara tidak ditemukan atau sudah diarsipkan.', 404);
  if (keAcaraPublik(e).status === 'selesai') return galat(c, 'Acara ini sudah selesai.', 410);
  const b = await bacaJson(c);
  const nama = bersihkanTeks(b.nama, 40);
  if (!nama) return galat(c, 'Namamu wajib diisi.');
  const [{ n }] = await d
    .select({ n: sql<number>`count(*)` })
    .from(s.participants)
    .where(eq(s.participants.event_id, e.id));
  if (Number(n) >= MAKS_PESERTA) return galat(c, 'Acara ini sudah penuh.', 409);
  const { p, akses } = await tambahPeserta(d, e, nama, b.sumber === 'app' ? 'app' : 'browser', false);
  await d.insert(s.participants).values(p);
  return c.json({ kode_akses: akses, peserta_id: p.id }, 201);
});

// ---------- simpan jam kosong / status hadir ----------

app.put('/api/acara/:kode/saya', async (c) => {
  const d = db(c);
  const e = await cariAcara(d, c.req.param('kode'));
  if (!e) return galat(c, 'Acara tidak ditemukan atau sudah diarsipkan.', 404);
  const saya = await pesertaDariAkses(d, e, c.req.header('x-akses'));
  if (!saya) return galat(c, 'Kode aksesmu tidak cocok. Gabung ulang lewat tautan.', 403);
  const pub = keAcaraPublik(e);
  if (pub.status === 'selesai') return galat(c, 'Acara ini sudah selesai.', 410);

  const b = await bacaJson(c);
  const status = b.status_hadir as StatusHadir | undefined;
  if (status !== undefined && !STATUS_HADIR.includes(status)) return galat(c, 'Status hadir tidak valid.');
  const nama = b.nama !== undefined ? bersihkanTeks(b.nama, 40) : undefined;
  if (b.nama !== undefined && !nama) return galat(c, 'Nama tidak boleh kosong.');

  const now = sekarangIso();
  const ops: any[] = [];
  const pertamaKali = saya.status_hadir === null;

  if (b.slot !== undefined) {
    if (pub.status !== 'pemilihan') return galat(c, 'Waktu sudah dikunci, jam kosong tidak bisa diubah lagi.', 409);
    if (!Array.isArray(b.slot)) return galat(c, 'Format slot tidak valid.');
    const sah = new Set(daftarSlot(e));
    const dipilih = [...new Set(b.slot.map(String))];
    if (dipilih.length > sah.size) return galat(c, 'Terlalu banyak slot.', 413);
    if (dipilih.some((k) => !sah.has(k))) return galat(c, 'Ada jam di luar rentang acara.');
    // Hapus + tulis ulang hanya baris milik peserta ini dalam satu batch atomik,
    // sehingga peserta lain yang menyimpan bersamaan tidak saling menimpa.
    ops.push(d.delete(s.availability).where(eq(s.availability.participant_id, saya.id)));
    const baris = dipilih.map((k) => ({
      id: idBaru(),
      participant_id: saya.id,
      slot_id: e.id + '_' + k,
      bisa_hadir: 1,
      diperbarui_pada: now,
    }));
    for (const x of chunk(baris, 18)) ops.push(d.insert(s.availability).values(x));
  }

  const set: Partial<Peserta> = { terakhir_aktif: now };
  if (status) set.status_hadir = status;
  else if (pertamaKali && b.slot !== undefined) set.status_hadir = 'datang';
  if (nama) set.nama = nama;
  ops.push(d.update(s.participants).set(set).where(eq(s.participants.id, saya.id)));
  await d.batch(ops as [any, ...any[]]);

  if (pertamaKali && !saya.pembuat) {
    // Kabari pembuat acara bahwa ada yang baru mengisi.
    c.executionCtx.waitUntil(
      (async () => {
        const pembuat = await d
          .select({ id: s.participants.id })
          .from(s.participants)
          .where(and(eq(s.participants.event_id, e.id), eq(s.participants.pembuat, 1)));
        await kirimKe(c, d, pembuat.map((p) => p.id), e.judul, `${nama || saya.nama} baru mengisi jam kosong.`, {
          kode: e.kode_undangan,
          layar: 'siapa',
        });
      })().catch(console.error),
    );
  }

  const segar = await d.query.participants.findFirst({ where: eq(s.participants.id, saya.id) });
  return c.json(await detailAcara(d, e, segar ?? saya, false));
});

// ---------- token push ----------

app.post('/api/acara/:kode/push', async (c) => {
  const d = db(c);
  const e = await cariAcara(d, c.req.param('kode'));
  if (!e) return galat(c, 'Acara tidak ditemukan.', 404);
  const saya = await pesertaDariAkses(d, e, c.req.header('x-akses'));
  if (!saya) return galat(c, 'Kode akses tidak cocok.', 403);
  const b = await bacaJson(c);
  const token = typeof b.token === 'string' ? b.token.trim() : '';
  const platform = b.platform === 'ios' ? 'ios' : b.platform === 'android' ? 'android' : null;
  if (!/^(Exponent|Expo)PushToken\[[^\]]{10,200}\]$/.test(token) || !platform) return galat(c, 'Token notifikasi tidak valid.');
  await d.batch([
    d
      .insert(s.pushTokens)
      .values({ id: idBaru(), participant_id: saya.id, token, platform, dibuat_pada: sekarangIso() })
      .onConflictDoNothing(),
    d.update(s.participants).set({ sumber: 'app' }).where(eq(s.participants.id, saya.id)),
  ]);
  return c.json({ ok: true });
});

// ---------- kunci waktu final (pengelola) ----------

app.post('/api/acara/:kode/kunci', async (c) => {
  const d = db(c);
  const e = await cariAcara(d, c.req.param('kode'));
  if (!e) return galat(c, 'Acara tidak ditemukan.', 404);
  if (!(await cekPengelola(e, c.req.header('x-kelola')))) return galat(c, 'Hanya pembuat acara yang bisa mengunci waktu.', 403);
  if (e.status !== 'pemilihan') return galat(c, 'Waktu acara sudah dikunci.', 409);
  const b = await bacaJson(c);
  const mulai = String(b.mulai ?? '');
  if (!jendelaValid(e, mulai)) return galat(c, 'Jam yang dipilih di luar rentang acara.');

  const utc = slotKeUtc(mulai, e.zona_menit);
  const now = Date.now();
  const pengingat = [
    { jenis: 'h_minus_1' as const, kirim_pada: tambahJamIso(utc, -24) },
    { jenis: 'jam_minus_2' as const, kirim_pada: tambahJamIso(utc, -2) },
  ].filter((r) => new Date(r.kirim_pada).getTime() > now);

  await d.batch([
    d
      .update(s.events)
      .set({
        status: 'terkunci',
        waktu_final: mulai,
        waktu_final_utc: utc,
        kedaluwarsa_pada: tambahJamIso(utc, ARSIP_HARI * 24 + e.durasi_menit / 60),
      })
      .where(and(eq(s.events.id, e.id), eq(s.events.status, 'pemilihan'))),
    d.delete(s.reminders).where(and(eq(s.reminders.event_id, e.id), eq(s.reminders.status, 'menunggu'), sql`${s.reminders.jenis} != 'ingatkan_belum_isi'`)),
    ...pengingat.map((r) => d.insert(s.reminders).values({ id: idBaru(), event_id: e.id, status: 'menunggu', ...r })),
  ]);

  const { tanggal } = pecahSlot(mulai);
  const teks = `${HARI_PANJANG[hariKe(tanggal)]}, ${tglAngka(tanggal)} ${namaBulan(tanggal)} · ${labelJam(mulai, e.durasi_menit)}`;
  const peserta = await d.select({ id: s.participants.id }).from(s.participants).where(eq(s.participants.event_id, e.id));
  const hasil = await kirimKe(c, d, peserta.map((p) => p.id), `Jadi! ${e.judul}`, teks + (e.lokasi ? ` di ${e.lokasi}` : ''), {
    kode: e.kode_undangan,
    layar: 'siapa',
  });

  const segar = (await d.query.events.findFirst({ where: eq(s.events.id, e.id) }))!;
  return c.json({ ...(await detailAcara(d, segar, null, true)), dikabari: peserta.length, push_terkirim: hasil.terkirim });
});

app.post('/api/acara/:kode/buka', async (c) => {
  const d = db(c);
  const e = await cariAcara(d, c.req.param('kode'));
  if (!e) return galat(c, 'Acara tidak ditemukan.', 404);
  if (!(await cekPengelola(e, c.req.header('x-kelola')))) return galat(c, 'Hanya pembuat acara yang bisa membuka kunci.', 403);
  if (e.status !== 'terkunci') return galat(c, 'Acara tidak sedang terkunci.', 409);
  await d.batch([
    d
      .update(s.events)
      .set({
        status: 'pemilihan',
        waktu_final: null,
        waktu_final_utc: null,
        kedaluwarsa_pada: slotKeUtc(tambahHari(e.tanggal_selesai, ARSIP_HARI + 1) + 'T00', e.zona_menit),
      })
      .where(eq(s.events.id, e.id)),
    d.delete(s.reminders).where(and(eq(s.reminders.event_id, e.id), eq(s.reminders.status, 'menunggu'))),
  ]);
  const segar = (await d.query.events.findFirst({ where: eq(s.events.id, e.id) }))!;
  return c.json(await detailAcara(d, segar, null, true));
});

// ---------- ingatkan yang belum isi (sekali per acara) ----------

app.post('/api/acara/:kode/ingatkan', async (c) => {
  const d = db(c);
  const e = await cariAcara(d, c.req.param('kode'));
  if (!e) return galat(c, 'Acara tidak ditemukan.', 404);
  if (!(await cekPengelola(e, c.req.header('x-kelola')))) return galat(c, 'Hanya pembuat acara yang bisa mengingatkan.', 403);
  const sudah = await d.query.reminders.findFirst({
    where: and(eq(s.reminders.event_id, e.id), eq(s.reminders.jenis, 'ingatkan_belum_isi')),
  });
  if (sudah) return galat(c, 'Peserta yang belum isi sudah pernah diingatkan.', 409);
  const belum = await d
    .select({ id: s.participants.id, nama: s.participants.nama })
    .from(s.participants)
    .where(and(eq(s.participants.event_id, e.id), isNull(s.participants.status_hadir)));
  const hasil = await kirimKe(c, d, belum.map((p) => p.id), e.judul, `${e.pembuat_nama} menunggu jam kosongmu. Cuma 10 detik!`, {
    kode: e.kode_undangan,
    layar: 'isi',
  });
  await d.insert(s.reminders).values({
    id: idBaru(),
    event_id: e.id,
    jenis: 'ingatkan_belum_isi',
    kirim_pada: sekarangIso(),
    status: hasil.ok ? 'terkirim' : 'gagal',
  });
  return c.json({ belum: belum.map((p) => p.nama), push_terkirim: hasil.terkirim });
});

// ---------- halaman tautan: pratinjau WhatsApp (Open Graph) ----------

const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

app.get('/a/:kode', async (c) => {
  if (!c.env.ASSETS) return c.text('Halaman web belum dibangun (jalankan npm run build:web).', 404);
  const index = await c.env.ASSETS.fetch(new Request(new URL('/index.html', c.req.url)));
  const e = await cariAcara(db(c), c.req.param('kode')).catch(() => null);
  if (!e) return new Response(index.body, index);
  const judul = `${e.judul} · isi jam kosongmu`;
  const desk = `${e.pembuat_nama} ngajak kamu. Pilih jam di ${labelRentang(e.tanggal_mulai, e.tanggal_selesai)}${
    e.lokasi ? ' · ' + e.lokasi : ''
  }. Tanpa daftar, tanpa pasang aplikasi.`;
  const meta = `<meta property="og:title" content="${esc(judul)}"><meta property="og:description" content="${esc(desk)}"><meta property="og:type" content="website"><meta name="description" content="${esc(desk)}">`;
  return new HTMLRewriter()
    .on('title', { element: (el) => void el.setInnerContent(judul) })
    .on('head', { element: (el) => void el.append(meta, { html: true }) })
    .transform(new Response(index.body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } }));
});

app.all('/api/*', (c) => galat(c, 'Alamat API tidak dikenal.', 404));

app.all('*', async (c) => {
  if (!c.env.ASSETS) return c.text('jadiin API', 200);
  return c.env.ASSETS.fetch(c.req.raw);
});

// ---------- cron: pengingat & arsip ----------

const JUDUL_PENGINGAT: Record<string, (judul: string) => string> = {
  h_minus_1: (j) => `Besok: ${j}`,
  jam_minus_2: (j) => `2 jam lagi: ${j}`,
};

export async function jalankanCron(env: Env) {
  const d: Db = drizzle(env.DB, { schema: s });
  const now = sekarangIso();
  const jatuhTempo = await d
    .select()
    .from(s.reminders)
    .where(and(eq(s.reminders.status, 'menunggu'), lte(s.reminders.kirim_pada, now)))
    .limit(40);

  for (const r of jatuhTempo) {
    const e = await d.query.events.findFirst({ where: eq(s.events.id, r.event_id) });
    if (!e || e.status !== 'terkunci' || !e.waktu_final) {
      await d.update(s.reminders).set({ status: 'gagal' }).where(eq(s.reminders.id, r.id));
      continue;
    }
    const peserta = await d
      .select({ id: s.participants.id, status_hadir: s.participants.status_hadir })
      .from(s.participants)
      .where(eq(s.participants.event_id, e.id));
    const tujuan = peserta.filter((p) => p.status_hadir !== 'belum_bisa').map((p) => p.id);
    const isi = `${labelJam(e.waktu_final, e.durasi_menit)}${e.lokasi ? ' · ' + e.lokasi : ''}`;
    const judul = (JUDUL_PENGINGAT[r.jenis] ?? ((j: string) => j))(e.judul);
    const hasil = await kirimKe({ env }, d, tujuan, judul, isi, { kode: e.kode_undangan, layar: 'siapa' });
    await d.update(s.reminders).set({ status: hasil.ok ? 'terkirim' : 'gagal' }).where(eq(s.reminders.id, r.id));
  }

  // Tandai selesai & hapus acara kedaluwarsa (cascade ke slot, peserta, dll).
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE events SET status='selesai' WHERE status='terkunci' AND waktu_final_utc IS NOT NULL
       AND datetime(waktu_final_utc, '+' || durasi_menit || ' minutes') < datetime('now')`,
    ),
    env.DB.prepare(`DELETE FROM events WHERE kedaluwarsa_pada < ?`).bind(now),
  ]);
}

export default {
  fetch: app.fetch,
  async scheduled(_ev: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(jalankanCron(env));
  },
} satisfies ExportedHandler<Env>;
