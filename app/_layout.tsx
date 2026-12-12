import React, { useEffect, useRef, useState } from 'react';
import { AppState as RNAppState, View } from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { NunitoSans_700Bold, NunitoSans_800ExtraBold } from '@expo-google-fonts/nunito-sans';
import { SourceSans3_400Regular, SourceSans3_600SemiBold, SourceSans3_700Bold } from '@expo-google-fonts/source-sans-3';
import * as SplashScreen from 'expo-splash-screen';
import { hydrate, setState, useStore, getState } from '@/lib/store';
import { loadTokens, startSync, track } from '@/lib/api';
import { loadCachedContent, refreshContent } from '@/lib/remote';
import { rescheduleReminders } from '@/lib/services';
import { ToastProvider } from '@/components/ui';
import { C } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const OPEN = ['/profil/confidentialite-detail', '/onb', '/auth', '/alerte', '/aide', '/verrou'];
const isOpen = (p: string) => p === '/' || OPEN.some((o) => p === o || p.startsWith(o + '/'));

function Guard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const onboarded = useStore((s) => s.onboarded);
  const locked = useStore((s) => s.locked && s.pinEnabled);
  const step = useStore((s) => s.onbStep);
  useEffect(() => {
    if (locked && !path.startsWith('/verrou') && !path.startsWith('/alerte') && !path.startsWith('/aide')) router.replace('/verrou/deverrouiller' as never);
    else if (!locked && !onboarded && !isOpen(path)) router.replace((step && step !== 'splash' ? `/onb/${step}` : '/onb/bienvenue') as never);
  }, [locked, onboarded, path, router, step]);
  return <>{children}</>;
}

export default function Root() {
  const [ready, setReady] = useState(false);
  const [fontsLoaded] = useFonts({ NunitoSans_700Bold, NunitoSans_800ExtraBold, SourceSans3_400Regular, SourceSans3_600SemiBold, SourceSans3_700Bold });
  const bgAt = useRef<number | null>(null);
  useEffect(() => { hydrate().then(async () => { await loadCachedContent(); await loadTokens(); setReady(true); rescheduleReminders(); startSync(); refreshContent(); track('app_open'); }); }, []);
  useEffect(() => { if (ready && fontsLoaded) SplashScreen.hideAsync().catch(() => {}); }, [ready, fontsLoaded]);
  // verrouillage à la mise en arrière-plan (SEC : délai réglable)
  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (st) => {
      const s = getState();
      if (st === 'background' || st === 'inactive') { if (bgAt.current === null) bgAt.current = Date.now(); }
      else if (st === 'active') {
        if (s.pinEnabled && bgAt.current !== null && Date.now() - bgAt.current >= s.lockDelay * 60000) setState({ locked: true });
        bgAt.current = null;
      }
    });
    return () => sub.remove();
  }, []);
  if (!ready || !fontsLoaded) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <StatusBar style="dark" />
        <Guard>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          </Stack>
        </Guard>
      </ToastProvider>
    </SafeAreaProvider>
  );
}
