import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Units = 'metric' | 'imperial';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface SettingsState {
  ageConfirmed: boolean;
  ageConfirmedAt?: number;
  units: Units;
  includeClosed: boolean;
  sound: boolean;
  haptics: boolean;
  theme: ThemePreference;
  passengerUntil?: number;
  setAgeConfirmed: (confirmed: boolean) => void;
  setUnits: (units: Units) => void;
  setIncludeClosed: (includeClosed: boolean) => void;
  setSound: (sound: boolean) => void;
  setHaptics: (haptics: boolean) => void;
  setTheme: (theme: ThemePreference) => void;
  setPassengerUntil: (passengerUntil?: number) => void;
}

const region = getLocales()[0]?.regionCode;
const imperialRegions = new Set(['US', 'LR', 'MM']);
const initialUnits: Units = region && imperialRegions.has(region) ? 'imperial' : 'metric';

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ageConfirmed: false,
      units: initialUnits,
      includeClosed: false,
      sound: true,
      haptics: true,
      theme: 'system',
      setAgeConfirmed: (confirmed) =>
        set({ ageConfirmed: confirmed, ageConfirmedAt: confirmed ? Date.now() : undefined }),
      setUnits: (units) => set({ units }),
      setIncludeClosed: (includeClosed) => set({ includeClosed }),
      setSound: (sound) => set({ sound }),
      setHaptics: (haptics) => set({ haptics }),
      setTheme: (theme) => set({ theme }),
      setPassengerUntil: (passengerUntil) => set({ passengerUntil }),
    }),
    {
      name: 'liquorCompass:settings',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      migrate: (persistedState) => persistedState as SettingsState,
      partialize: (state) => ({
        ageConfirmed: state.ageConfirmed,
        ageConfirmedAt: state.ageConfirmedAt,
        units: state.units,
        includeClosed: state.includeClosed,
        sound: state.sound,
        haptics: state.haptics,
        theme: state.theme,
        passengerUntil: state.passengerUntil,
      }),
    },
  ),
);
