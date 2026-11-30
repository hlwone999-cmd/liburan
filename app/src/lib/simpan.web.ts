/** Versi browser: localStorage (tetap di perangkat ini saja). */
const aman = <T,>(f: () => T, cadangan: T): T => {
  try {
    return f();
  } catch {
    return cadangan;
  }
};

export const baca = async (k: string) => aman(() => window.localStorage.getItem(k), null);
export const tulis = async (k: string, v: string) => aman(() => window.localStorage.setItem(k, v), undefined);
export const hapus = async (k: string) => aman(() => window.localStorage.removeItem(k), undefined);
