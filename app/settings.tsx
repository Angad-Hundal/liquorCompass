import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Link } from 'expo-router';
import { BodyText } from '@/components/BodyText';
import { ParchmentScreen } from '@/components/ParchmentScreen';
import { ScrollCard } from '@/components/ScrollCard';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useSettingsStore, type ThemePreference, type Units } from '@/store/settings';
import { useTheme } from '@/theme/useTheme';

function ChoiceRow<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly T[]; onChange: (value: T) => void }) {
  const { colors } = useTheme();
  return <View style={styles.row}>
    <BodyText style={styles.rowTitle}>{label}</BodyText>
    <View style={styles.choices}>{options.map((option) => <Pressable key={option} onPress={() => onChange(option)} accessibilityRole="button" accessibilityState={{ selected: option === value }} style={[styles.choice, { borderColor: colors.ink, backgroundColor: option === value ? colors.ink : 'transparent' }]}>
      <BodyText style={{ fontSize: 15, color: option === value ? colors.panel : colors.ink }}>{option}</BodyText>
    </Pressable>)}</View>
  </View>;
}

function ToggleRow({ label, value, onValueChange }: { label: string; value: boolean; onValueChange: (value: boolean) => void }) {
  const { colors } = useTheme();
  return <View style={styles.row}>
    <BodyText style={styles.rowTitle}>{label}</BodyText>
    <Switch value={value} onValueChange={onValueChange} trackColor={{ false: colors.inkMuted, true: colors.teal }} thumbColor={colors.panel} accessibilityLabel={label} />
  </View>;
}

export default function SettingsScreen() {
  const { colors } = useTheme();
  const settings = useSettingsStore();
  return <ParchmentScreen scroll contentStyle={styles.page}>
    <Link href="/compass" style={[styles.back, { color: colors.ink }]}>← Back to compass</Link>
    <ScreenTitle>Captain&apos;s Quarters</ScreenTitle>
    <ScrollCard>
      <ChoiceRow label="Distance units" value={settings.units} options={['metric', 'imperial'] as const} onChange={(value: Units) => settings.setUnits(value)} />
      <ToggleRow label="Include closed stores" value={settings.includeClosed} onValueChange={settings.setIncludeClosed} />
      <ToggleRow label="Sound" value={settings.sound} onValueChange={settings.setSound} />
      <ToggleRow label="Haptics" value={settings.haptics} onValueChange={settings.setHaptics} />
      <ChoiceRow label="Theme" value={settings.theme} options={['system', 'light', 'dark'] as const} onChange={(value: ThemePreference) => settings.setTheme(value)} />
    </ScrollCard>
    <BodyText>Responsible drinking</BodyText>
    <BodyText>Please drink responsibly. Never drink and drive.</BodyText>
    <BodyText>Data and accuracy</BodyText>
    <BodyText>Locations and hours come from OpenStreetMap, a community-maintained map. They may be out of date.</BodyText>
    <BodyText style={{ color: colors.inkMuted }}>© OpenStreetMap contributors</BodyText>
    <BodyText style={{ color: colors.inkMuted }}>Version 1.0.0</BodyText>
  </ParchmentScreen>;
}

const styles = StyleSheet.create({
  page: { gap: 18 },
  back: { minHeight: 48, textAlignVertical: 'center', fontSize: 17 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowTitle: { flex: 1, fontSize: 16 },
  choices: { flexDirection: 'row', gap: 4 },
  choice: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 6 },
});
