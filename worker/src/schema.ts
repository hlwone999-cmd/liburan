import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

// Cermin dari migrations/0001_init.sql — ubah keduanya bersamaan.

export const events = sqliteTable('events', {
  id: text('id').primaryKey(),
  judul: text('judul').notNull(),
  lokasi: text('lokasi'),
  tanggal_mulai: text('tanggal_mulai').notNull(),
  tanggal_selesai: text('tanggal_selesai').notNull(),
  durasi_menit: integer('durasi_menit').notNull(),
  jam_mulai: integer('jam_mulai').notNull(),
  jam_selesai: integer('jam_selesai').notNull(),
  zona_menit: integer('zona_menit').notNull(),
  kode_undangan: text('kode_undangan').notNull(),
  kode_pengelola: text('kode_pengelola').notNull(),
  pembuat_nama: text('pembuat_nama').notNull(),
  status: text('status', { enum: ['pemilihan', 'terkunci', 'selesai'] }).notNull(),
  waktu_final: text('waktu_final'),
  waktu_final_utc: text('waktu_final_utc'),
  dibuat_pada: text('dibuat_pada').notNull(),
  kedaluwarsa_pada: text('kedaluwarsa_pada').notNull(),
});

export const timeSlots = sqliteTable('time_slots', {
  id: text('id').primaryKey(),
  event_id: text('event_id').notNull(),
  kunci: text('kunci').notNull(),
  mulai: text('mulai').notNull(),
  selesai: text('selesai').notNull(),
});

export const participants = sqliteTable('participants', {
  id: text('id').primaryKey(),
  event_id: text('event_id').notNull(),
  nama: text('nama').notNull(),
  kode_akses: text('kode_akses').notNull(),
  status_hadir: text('status_hadir', { enum: ['datang', 'mungkin', 'belum_bisa'] }),
  sumber: text('sumber', { enum: ['app', 'browser'] }).notNull(),
  pembuat: integer('pembuat').notNull(),
  terakhir_aktif: text('terakhir_aktif').notNull(),
  dibuat_pada: text('dibuat_pada').notNull(),
});

export const availability = sqliteTable('availability', {
  id: text('id').primaryKey(),
  participant_id: text('participant_id').notNull(),
  slot_id: text('slot_id').notNull(),
  bisa_hadir: integer('bisa_hadir').notNull(),
  diperbarui_pada: text('diperbarui_pada').notNull(),
});

export const pushTokens = sqliteTable('push_tokens', {
  id: text('id').primaryKey(),
  participant_id: text('participant_id').notNull(),
  token: text('token').notNull(),
  platform: text('platform', { enum: ['android', 'ios'] }).notNull(),
  dibuat_pada: text('dibuat_pada').notNull(),
});

export const reminders = sqliteTable('reminders', {
  id: text('id').primaryKey(),
  event_id: text('event_id').notNull(),
  jenis: text('jenis', { enum: ['h_minus_1', 'jam_minus_2', 'ingatkan_belum_isi'] }).notNull(),
  kirim_pada: text('kirim_pada').notNull(),
  status: text('status', { enum: ['menunggu', 'terkirim', 'gagal'] }).notNull(),
});
