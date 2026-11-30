/** Di browser tidak ada push otomatis — sebagai gantinya ditawari pasang aplikasi. */
export const pushDidukung = false;
export const statusIzin = async (): Promise<'diizinkan' | 'ditolak' | 'belum'> => 'ditolak';
export const sudahDitawari = async () => true;
export const tandaiDitawari = async () => undefined;
export const aktifkanPengingat = async () => false;
export const daftarkanBilaDiizinkan = async (_kode: string) => undefined;
export const dengarkanKetukan = () => () => undefined;
export const sinkron = async () => undefined;
