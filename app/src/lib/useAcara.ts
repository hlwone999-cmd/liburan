import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { normalKode, type DetailAcara } from '@shared';
import { api, GalatApi } from './api';
import { ambilIkatan, type Ikatan } from './identitas';

/** Ambil detail acara dari URL /a/[kode], segarkan tiap 15 detik selama layar aktif. */
export function useAcara(opsi: { segarkan?: boolean } = {}) {
  const params = useLocalSearchParams<{ kode: string }>();
  const kode = normalKode(String(params.kode || ''));
  const [data, setData] = useState<DetailAcara | null>(null);
  const [ikatan, setIkatan] = useState<Ikatan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const hidup = useRef(true);

  const muat = useCallback(async () => {
    try {
      const i = await ambilIkatan(kode);
      const d = await api.detail(kode, i);
      if (!hidup.current) return;
      setIkatan(i);
      setData(d);
      setGalat(null);
    } catch (e) {
      if (!hidup.current) return;
      setGalat(e instanceof GalatApi ? e.message : 'Gagal memuat acara.');
    } finally {
      if (hidup.current) setMemuat(false);
    }
  }, [kode]);

  useEffect(() => {
    hidup.current = true;
    return () => {
      hidup.current = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      muat();
      if (!opsi.segarkan) return;
      const t = setInterval(() => {
        if (AppState.currentState === 'active') muat();
      }, 15000);
      return () => clearInterval(t);
    }, [muat, opsi.segarkan]),
  );

  return { kode, data, setData, ikatan, setIkatan, galat, memuat, muat };
}
