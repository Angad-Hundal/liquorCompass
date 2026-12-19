import { Linking, Text, StyleSheet } from 'react-native';
import { GOOGLE_MAPS_ATTRIBUTION_URL } from '@/constants/config';
import type { Store } from '@/utils/types';
import { useTheme } from '@/theme/useTheme';
import { FONT_FAMILY, FONT_SIZES } from '@/theme/fonts';

export function PlacesAttribution({ providers = [] }: { providers?: Store['attributions'] }) {
  const { colors } = useTheme();
  return <>
    <Text accessibilityRole="link" onPress={() => void Linking.openURL(GOOGLE_MAPS_ATTRIBUTION_URL)} style={[styles.text, { color: colors.inkMuted }]}>Google Maps</Text>
    {providers.map((provider) => <Text key={provider.provider} accessibilityRole={provider.providerUri ? 'link' : 'text'} onPress={provider.providerUri ? () => void Linking.openURL(provider.providerUri!) : undefined} style={[styles.text, { color: colors.inkMuted }]}>{provider.provider}</Text>)}
  </>;
}
const styles = StyleSheet.create({ text: { fontFamily: FONT_FAMILY.body, fontSize: FONT_SIZES.caption, textAlign: 'center' } });
