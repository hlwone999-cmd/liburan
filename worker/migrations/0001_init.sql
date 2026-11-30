-- Jadiin: skema awal (Cloudflare D1 / SQLite).
-- Tidak ada tabel akun: identitas = kode acak yang disimpan di perangkat (disimpan di sini sebagai hash SHA-256).

CREATE TABLE events (
  id TEXT PRIMARY KEY,
  judul TEXT NOT NULL,
  lokasi TEXT,
  tanggal_mulai TEXT NOT NULL,          -- YYYY-MM-DD (waktu lokal acara)
  tanggal_selesai TEXT NOT NULL,
  durasi_menit INTEGER NOT NULL,
  jam_mulai INTEGER NOT NULL DEFAULT 10, -- rentang jam harian yang ditawarkan
  jam_selesai INTEGER NOT NULL DEFAULT 22,
  zona_menit INTEGER NOT NULL DEFAULT 420, -- selisih terhadap UTC (WIB = 420)
  kode_undangan TEXT NOT NULL UNIQUE,
  kode_pengelola TEXT NOT NULL,          -- hash
  pembuat_nama TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pemilihan' CHECK (status IN ('pemilihan','terkunci','selesai')),
  waktu_final TEXT,                      -- kunci slot lokal awal, mis. 2026-12-19T19
  waktu_final_utc TEXT,                  -- ISO UTC
  dibuat_pada TEXT NOT NULL,
  kedaluwarsa_pada TEXT NOT NULL
);
CREATE INDEX idx_events_kedaluwarsa ON events(kedaluwarsa_pada);

CREATE TABLE time_slots (
  id TEXT PRIMARY KEY,                   -- <event_id>_<YYYY-MM-DDTHH>
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  kunci TEXT NOT NULL,                   -- YYYY-MM-DDTHH lokal
  mulai TEXT NOT NULL,                   -- ISO UTC
  selesai TEXT NOT NULL
);
CREATE INDEX idx_slots_event ON time_slots(event_id);

CREATE TABLE participants (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  kode_akses TEXT NOT NULL,              -- hash
  status_hadir TEXT CHECK (status_hadir IN ('datang','mungkin','belum_bisa')), -- NULL = belum mengisi
  sumber TEXT NOT NULL DEFAULT 'browser' CHECK (sumber IN ('app','browser')),
  pembuat INTEGER NOT NULL DEFAULT 0,
  terakhir_aktif TEXT NOT NULL,
  dibuat_pada TEXT NOT NULL
);
CREATE INDEX idx_participants_event ON participants(event_id);
CREATE UNIQUE INDEX idx_participants_akses ON participants(kode_akses);

CREATE TABLE availability (
  id TEXT PRIMARY KEY,
  participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  slot_id TEXT NOT NULL REFERENCES time_slots(id) ON DELETE CASCADE,
  bisa_hadir INTEGER NOT NULL DEFAULT 1,
  diperbarui_pada TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_availability_unik ON availability(participant_id, slot_id);
CREATE INDEX idx_availability_slot ON availability(slot_id);

CREATE TABLE push_tokens (
  id TEXT PRIMARY KEY,
  participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('android','ios')),
  dibuat_pada TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_push_unik ON push_tokens(participant_id, token);

CREATE TABLE reminders (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  jenis TEXT NOT NULL CHECK (jenis IN ('h_minus_1','jam_minus_2','ingatkan_belum_isi')),
  kirim_pada TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu','terkirim','gagal'))
);
CREATE INDEX idx_reminders_due ON reminders(status, kirim_pada);
CREATE INDEX idx_reminders_event ON reminders(event_id);
