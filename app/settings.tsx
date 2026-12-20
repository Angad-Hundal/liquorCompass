import { useState } from 'react';
import {
  Linking,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { BodyText } from '@/components/BodyText';
import { ParchmentScreen } from '@/components/ParchmentScreen';
import { PlacesAttribution } from '@/components/PlacesAttribution';
import { ScreenTitle } from '@/components/ScreenTitle';
import { ScrollCard } from '@/components/ScrollCard';
import { SettingsRow } from '@/components/SettingsRow';
import { APP_VERSION, PRIVACY_POLICY_URL } from '@/constants/config';
import { COPY } from '@/constants/copy';
import { THIRD_PARTY_LICENSES } from '@/constants/licenses';
import {
  useSettingsStore,
  type ThemePreference,
  type Units,
} from '@/store/settings';
import { FONT_FAMILY } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: readonly SegmentOption<T>[];
  onChange: (value: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segmented, { borderColor: colors.ink }]}>
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[
              styles.segment,
              index > 0 && { borderLeftWidth: 1.5, borderLeftColor: colors.ink },
              { backgroundColor: selected ? colors.ink : 'transparent' },
            ]}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[
                styles.segmentText,
                { color: selected ? colors.panel : colors.ink },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const UNIT_OPTIONS: readonly SegmentOption<Units>[] = [
  { value: 'metric', label: COPY.settingsScreen.metric },
  { value: 'imperial', label: COPY.settingsScreen.imperial },
];

const THEME_OPTIONS: readonly SegmentOption<ThemePreference>[] = [
  { value: 'system', label: COPY.settingsScreen.themeSystem },
  { value: 'light', label: COPY.settingsScreen.themeLight },
  { value: 'dark', label: COPY.settingsScreen.themeDark },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const settings = useSettingsStore();
  const [expanded, setExpanded] = useState<'responsible' | 'licenses' | null>(null);
  const licenseSummary =
    THIRD_PARTY_LICENSES.length > 0
      ? [
          COPY.settingsScreen.licensesBody,
          ...THIRD_PARTY_LICENSES.map(
            (item) => `${item.name} ${item.version} (${item.license})`,
          ),
        ].join('\n')
      : COPY.settingsScreen.licensesBody;

  const toggleExpanded = (key: 'responsible' | 'licenses') => {
    setExpanded((prev) => (prev === key ? null : key));
  };

  return (
    <ParchmentScreen scroll contentStyle={styles.page}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={COPY.accessibility.backToCompass}
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.backIcon, { color: colors.ink }]} aria-hidden>
            ←
          </Text>
        </Pressable>
        <ScreenTitle>{COPY.settings}</ScreenTitle>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollCard style={styles.card}>
        <SettingsRow
          label={COPY.settingsScreen.units}
          right={
            <SegmentedControl
              value={settings.units}
              options={UNIT_OPTIONS}
              onChange={settings.setUnits}
            />
          }
        />
        <SettingsRow
          label={COPY.settingsScreen.includeClosed}
          right={
            <Switch
              value={settings.includeClosed}
              onValueChange={settings.setIncludeClosed}
              trackColor={{ false: colors.inkMuted, true: colors.teal }}
              thumbColor={colors.panel}
              accessibilityLabel={COPY.settingsScreen.includeClosed}
            />
          }
        />
        <SettingsRow
          label={COPY.settingsScreen.sound}
          right={
            <Switch
              value={settings.sound}
              onValueChange={settings.setSound}
              trackColor={{ false: colors.inkMuted, true: colors.teal }}
              thumbColor={colors.panel}
              accessibilityLabel={COPY.settingsScreen.sound}
            />
          }
        />
        <SettingsRow
          label={COPY.settingsScreen.haptics}
          right={
            <Switch
              value={settings.haptics}
              onValueChange={settings.setHaptics}
              trackColor={{ false: colors.inkMuted, true: colors.teal }}
              thumbColor={colors.panel}
              accessibilityLabel={COPY.settingsScreen.haptics}
            />
          }
        />
        <SettingsRow
          label={COPY.settingsScreen.theme}
          right={
            <SegmentedControl
              value={settings.theme}
              options={THEME_OPTIONS}
              onChange={settings.setTheme}
            />
          }
        />
      </ScrollCard>

      <ScrollCard style={styles.card}>
        <SettingsRow
          label={COPY.settingsScreen.responsibleDrinking}
          subtitle={expanded === 'responsible' ? COPY.responsibleUse : undefined}
          right={<BodyText style={{ color: colors.inkMuted }}>{expanded === 'responsible' ? '−' : '+'}</BodyText>}
          onPress={() => toggleExpanded('responsible')}
        />
        <SettingsRow
          label={COPY.settingsScreen.dataAndAccuracy}
          subtitle={COPY.dataAccuracyBody}
        />
        <SettingsRow
          label={COPY.settingsScreen.privacyPolicy}
          subtitle={
            PRIVACY_POLICY_URL
              ? PRIVACY_POLICY_URL
              : COPY.settingsScreen.privacyComingSoon
          }
          onPress={
            PRIVACY_POLICY_URL
              ? () => void Linking.openURL(PRIVACY_POLICY_URL)
              : undefined
          }
        />
        <SettingsRow
          label={COPY.settingsScreen.placesAttribution}
          subtitle={COPY.settingsScreen.placesAttributionBody}
          right={<PlacesAttribution />}
        />
        <SettingsRow
          label={COPY.settingsScreen.licenses}
          subtitle={expanded === 'licenses' ? licenseSummary : undefined}
          right={<BodyText style={{ color: colors.inkMuted }}>{expanded === 'licenses' ? '−' : '+'}</BodyText>}
          onPress={() => toggleExpanded('licenses')}
        />
        <SettingsRow
          label={COPY.settingsScreen.version}
          right={<BodyText style={{ color: colors.inkMuted }}>{APP_VERSION}</BodyText>}
        />
      </ScrollCard>
    </ParchmentScreen>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: 16,
    paddingBottom: 24,
  },
  header: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 28,
    lineHeight: 32,
  },
  headerSpacer: {
    width: 48,
  },
  card: {
    paddingVertical: 4,
    paddingHorizontal: 14,
    gap: 0,
  },
  segmented: {
    flexDirection: 'row',
    borderWidth: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  segment: {
    minHeight: 36,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 14,
  },
});
