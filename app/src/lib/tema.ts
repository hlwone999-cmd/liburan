import { Platform } from 'react-native';

/** Token warna "Ungu tinta + stabilo" dari desain Jadiin v2. */
export const W = {
  tinta: '#15133A',
  redup: '#5D5B7E',
  redup2: '#6F6E8F',
  latar: '#F1F2FB',
  putih: '#FFFFFF',
  ungu: '#4B3BE6',
  unguTua: '#3D2FCC',
  unguMini: '#5446E8',
  lila: '#E4E1FF',
  lila2: '#C6C0FF',
  lila3: '#8E82F5',
  lilaTeks: '#DCD8FF',
  lilaRedup: '#B9B6D9',
  stabilo: '#FFDD3C',
  merah: '#D13B2E',
  merahMuda: '#FFC2BA',
  merahLembut: '#FFB4AC',
  pink: '#FFE1DC',
  pinkTinta: '#B0322A',
  wa: '#128C4A',
  garis: '#E2E3F0',
  garis2: '#EDEEF6',
  putus: '#D3D4E6',
  putusGelap: '#8E8BB3',
};

/** Nama keluarga font yang didaftarkan di _layout (sudah di-subset untuk web). */
export const F = {
  teks: 'Jakarta-400',
  teks5: 'Jakarta-500',
  teks6: 'Jakarta-600',
  teks7: 'Jakarta-700',
  teks8: 'Jakarta-800',
  mono5: 'Plex-500',
  mono6: 'Plex-600',
  /** Archivo lebar 125% */
  lebar9: 'Archivo-X900',
  lebar8: 'Archivo-X800',
  /** Archivo 118% untuk judul acara */
  agakLebar9: 'Archivo-W900',
  /** Archivo ramping 70% untuk angka */
  ramping9: 'Archivo-C900',
  /** Archivo paling ramping 62% */
  sempit9: 'Archivo-N900',
};

export const FONT_ASET = {
  'Jakarta-400': require('../../assets/fonts/PlusJakartaSans_400Regular.ttf'),
  'Jakarta-500': require('../../assets/fonts/PlusJakartaSans_500Medium.ttf'),
  'Jakarta-600': require('../../assets/fonts/PlusJakartaSans_600SemiBold.ttf'),
  'Jakarta-700': require('../../assets/fonts/PlusJakartaSans_700Bold.ttf'),
  'Jakarta-800': require('../../assets/fonts/PlusJakartaSans_800ExtraBold.ttf'),
  'Plex-500': require('../../assets/fonts/IBMPlexMono_500Medium.ttf'),
  'Plex-600': require('../../assets/fonts/IBMPlexMono_600SemiBold.ttf'),
  'Archivo-X900': require('../../assets/fonts/Archivo-Expanded900.ttf'),
  'Archivo-X800': require('../../assets/fonts/Archivo-Expanded800.ttf'),
  'Archivo-W900': require('../../assets/fonts/Archivo-Wide900.ttf'),
  'Archivo-C900': require('../../assets/fonts/Archivo-Condensed900.ttf'),
  'Archivo-N900': require('../../assets/fonts/Archivo-Narrow900.ttf'),
};

export const bayang = {
  kecil: '0px 1px 2px rgba(21,19,58,0.06)',
  kartu: '0px 1px 2px rgba(21,19,58,0.06), 0px 8px 22px rgba(21,19,58,0.07)',
  panel: '0px 1px 2px rgba(21,19,58,0.06), 0px 10px 26px rgba(21,19,58,0.07)',
  tombol: '0px 12px 26px rgba(75,59,230,0.32)',
  hero: '0px 14px 30px rgba(75,59,230,0.30)',
};

export const PALET_AVATAR: [string, string][] = [
  ['#FFDD3C', '#15133A'],
  ['#4B3BE6', '#FFFFFF'],
  ['#15133A', '#FFFFFF'],
  ['#C6C0FF', '#15133A'],
  ['#FFE1DC', '#B0322A'],
];

export const diWeb = Platform.OS === 'web';
