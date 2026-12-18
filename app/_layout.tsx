import { useEffect, useState } from 'react';
import { Stack, usePathname, useRouter } from 'expo-router';
import { useFonts } from 'expo-font';
import { PirataOne_400Regular } from '@expo-google-fonts/pirata-one';
import { IMFellEnglish_400Regular, IMFellEnglish_400Regular_Italic } from '@expo-google-fonts/im-fell-english';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useSettingsStore } from '@/store/settings';
import { useTheme } from '@/theme/useTheme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const ageConfirmed = useSettingsStore((state) => state.ageConfirmed);
  const [hydrated, setHydrated] = useState(useSettingsStore.persist.hasHydrated());
  const [fontsLoaded, fontError] = useFonts({
    PirataOne_400Regular,
    IMFellEnglish_400Regular,
    IMFellEnglish_400Regular_Italic,
  });
  const { mode, colors } = useTheme();

  useEffect(() => useSettingsStore.persist.onFinishHydration(() => setHydrated(true)), []);
  useEffect(() => {
    if (!hydrated) return;
    if (!ageConfirmed && pathname !== '/age-gate') router.replace('/age-gate');
    if (ageConfirmed && pathname === '/age-gate') router.replace('/compass');
  }, [ageConfirmed, hydrated, pathname, router]);
  useEffect(() => {
    if (hydrated && (fontsLoaded || fontError)) void SplashScreen.hideAsync();
  }, [fontError, fontsLoaded, hydrated]);

  if (!hydrated || (!fontsLoaded && !fontError)) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="age-gate" />
        <Stack.Screen name="compass" />
        <Stack.Screen name="details" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="gallery" />
        <Stack.Screen name="debug" />
      </Stack>
    </SafeAreaProvider>
  );
}
