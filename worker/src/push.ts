import { chunk } from './util';

export interface PesanPush {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

/**
 * Kirim notifikasi lewat layanan Expo Push (https://exp.host).
 * Mengembalikan token yang ditolak permanen (DeviceNotRegistered) agar bisa dihapus.
 */
export async function kirimPush(pesan: PesanPush[], aksesToken?: string): Promise<{ ok: boolean; tokenMati: string[] }> {
  if (pesan.length === 0) return { ok: true, tokenMati: [] };
  const tokenMati: string[] = [];
  let ok = true;
  for (const bagian of chunk(pesan, 100)) {
    try {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          ...(aksesToken ? { authorization: 'Bearer ' + aksesToken } : {}),
        },
        body: JSON.stringify(bagian.map((p) => ({ ...p, sound: 'default', channelId: 'pengingat' }))),
      });
      if (!res.ok) {
        ok = false;
        continue;
      }
      const json = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };
      json.data?.forEach((t, i) => {
        if (t.status === 'error' && t.details?.error === 'DeviceNotRegistered') tokenMati.push(bagian[i].to);
      });
    } catch {
      ok = false;
    }
  }
  return { ok, tokenMati };
}
