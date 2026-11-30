/**
 * Klien relay Nostr minimal (NIP-01) — "database" gratis tanpa server sendiri.
 * Data dikirim ke beberapa relay publik sekaligus; cukup satu yang menerima.
 */
import { verifyEvent, type Event } from 'nostr-tools/pure';

export interface Filter {
  kinds?: number[];
  authors?: string[];
  '#d'?: string[];
  limit?: number;
}

const BAWAAN = [
  'wss://relay.damus.io',
  'wss://nos.lol',
  'wss://relay.primal.net',
  'wss://nostr.mom',
  'wss://relay.nostr.band',
  'wss://offchain.pub',
];

const dariEnv = String(process.env.EXPO_PUBLIC_RELAYS || '')
  .split(',')
  .map((x: string) => x.trim())
  .filter(Boolean);

export const RELAY: string[] = dariEnv.length ? dariEnv : BAWAAN;

const acakId = () => Math.random().toString(36).slice(2, 10);

/** Ambil event dari semua relay; selesai saat semua relay kirim EOSE atau batas waktu habis. */
export function ambil(filter: Filter[], batasMs = 4500): Promise<Event[]> {
  return new Promise((selesai) => {
    const hasil = new Map<string, Event>();
    let sisa = RELAY.length;
    let tuntas = false;
    const soket: WebSocket[] = [];
    const akhiri = () => {
      if (tuntas) return;
      tuntas = true;
      clearTimeout(jam);
      for (const s of soket) {
        try {
          s.close();
        } catch {
          /* abaikan */
        }
      }
      selesai([...hasil.values()]);
    };
    const satuSelesai = () => {
      sisa -= 1;
      if (sisa <= 0) akhiri();
    };
    const jam = setTimeout(akhiri, batasMs);
    for (const url of RELAY) {
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        satuSelesai();
        continue;
      }
      soket.push(ws);
      const sub = acakId();
      let beres = false;
      const tutup = () => {
        if (beres) return;
        beres = true;
        satuSelesai();
      };
      ws.onopen = () => ws.send(JSON.stringify(['REQ', sub, ...filter]));
      ws.onmessage = (m) => {
        let msg: unknown[];
        try {
          msg = JSON.parse(String(m.data));
        } catch {
          return;
        }
        if (msg[0] === 'EVENT' && msg[1] === sub) {
          const ev = msg[2] as Event;
          if (!hasil.has(ev.id) && verifyEvent(ev)) hasil.set(ev.id, ev);
        } else if ((msg[0] === 'EOSE' || msg[0] === 'CLOSED') && msg[1] === sub) {
          try {
            ws.send(JSON.stringify(['CLOSE', sub]));
          } catch {
            /* abaikan */
          }
          tutup();
        }
      };
      ws.onerror = tutup;
      ws.onclose = tutup;
    }
  });
}

/** Kirim event ke semua relay. Berhasil bila minimal satu relay menerima. */
export function terbitkan(ev: Event, batasMs = 7000): Promise<number> {
  return new Promise((selesai, gagal) => {
    let diterima = 0;
    let sisa = RELAY.length;
    let tuntas = false;
    const soket: WebSocket[] = [];
    const akhiri = () => {
      if (tuntas) return;
      tuntas = true;
      clearTimeout(jam);
      for (const s of soket) {
        try {
          s.close();
        } catch {
          /* abaikan */
        }
      }
      if (diterima > 0) selesai(diterima);
      else gagal(new Error('Tidak ada koneksi. Cek internetmu lalu coba lagi.'));
    };
    const jam = setTimeout(akhiri, batasMs);
    const satu = (ok: boolean) => {
      if (ok) diterima += 1;
      sisa -= 1;
      // Cukup dua relay (atau semuanya) supaya cepat tapi tetap ada cadangan.
      if (diterima >= 2 || sisa <= 0) akhiri();
    };
    for (const url of RELAY) {
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        satu(false);
        continue;
      }
      soket.push(ws);
      let beres = false;
      const lapor = (ok: boolean) => {
        if (beres) return;
        beres = true;
        satu(ok);
      };
      ws.onopen = () => ws.send(JSON.stringify(['EVENT', ev]));
      ws.onmessage = (m) => {
        try {
          const msg = JSON.parse(String(m.data));
          if (msg[0] === 'OK' && msg[1] === ev.id) lapor(!!msg[2] || /duplicate/i.test(String(msg[3])));
        } catch {
          /* abaikan */
        }
      };
      ws.onerror = () => lapor(false);
      ws.onclose = () => lapor(false);
    }
  });
}
