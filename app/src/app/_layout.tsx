import '@/lib/polyfill';
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FONT_ASET, W } from '@/lib/tema';
import { dengarkanKetukan } from '@/lib/notif';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function Akar() {
  const [siap, galat] = useFonts(FONT_ASET);

  useEffect(() => {
    if (siap || galat) SplashScreen.hideAsync().catch(() => undefined);
  }, [siap, galat]);

  useEffect(() => dengarkanKetukan(), []);

  // Di web jangan tahan tampilan menunggu font (target < 3 detik di 3G); font menyusul.
  if (!siap && !galat && Platform.OS !== 'web') return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: W.latar }, animation: 'slide_from_right' }} />
    </SafeAreaProvider>
  );
}
