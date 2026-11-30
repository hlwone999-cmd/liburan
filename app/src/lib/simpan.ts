/**
 * Penyimpanan identitas tanpa akun.
 * HP: SecureStore (Keychain / Keystore). Web: lihat simpan.web.ts (localStorage).
 */
import * as SecureStore from 'expo-secure-store';

export const baca = (k: string) => SecureStore.getItemAsync(k);
export const tulis = (k: string, v: string) => SecureStore.setItemAsync(k, v);
export const hapus = (k: string) => SecureStore.deleteItemAsync(k);
