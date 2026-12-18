import { useColorScheme } from 'react-native';
import { useSettingsStore } from '@/store/settings';
import { TOKENS } from './tokens';

export function useTheme() {
  const preference = useSettingsStore((state) => state.theme);
  const systemScheme = useColorScheme();
  const mode = preference === 'system' ? systemScheme ?? 'light' : preference;
  return { mode, colors: TOKENS[mode] } as const;
}
