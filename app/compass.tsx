import { StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import { Badge } from '@/components/Badge';
import { BodyText } from '@/components/BodyText';
import { CompassRose } from '@/components/CompassRose';
import { InkButton } from '@/components/InkButton';
import { ParchmentScreen } from '@/components/ParchmentScreen';
import { ScrollCard } from '@/components/ScrollCard';
import { ScreenTitle } from '@/components/ScreenTitle';
import { COPY } from '@/constants/copy';
import { useTheme } from '@/theme/useTheme';

export default function CompassScreen() {
  const { colors } = useTheme();
  return (
    <ParchmentScreen scroll contentStyle={styles.page}>
      <View style={styles.header}><ScreenTitle>{COPY.appName}</ScreenTitle><Link href="/settings" style={[styles.gear, { color: colors.ink }]} accessibilityLabel="Settings">⚙</Link></View>
      <BodyText style={styles.center}>The compass and nearest store arrive in the next stage.</BodyText>
      <CompassRose size={260} />
      <BodyText style={styles.center}>Set sail for the nearest treasure.</BodyText>
      <ScrollCard>
        <ScreenTitle size="h2">Your chart awaits</ScreenTitle>
        <Badge kind="unknown" />
        <BodyText>Location and store data will appear here.</BodyText>
      </ScrollCard>
      <Link href="/details" asChild><InkButton title="Unroll the chart" /></Link>
      <BodyText style={[styles.credit, { color: colors.inkMuted }]}>© OpenStreetMap contributors</BodyText>
      <Link href="/gallery" style={[styles.devLink, { color: colors.inkMuted }]}>Open component gallery</Link>
    </ParchmentScreen>
  );
}

const styles = StyleSheet.create({
  page: { alignItems: 'center', gap: 18, paddingVertical: 16 },
  header: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  gear: { position: 'absolute', right: 0, fontSize: 28, minWidth: 48, minHeight: 48, textAlign: 'center', textAlignVertical: 'center' },
  center: { textAlign: 'center' },
  credit: { fontSize: 13, textAlign: 'center' },
  devLink: { textDecorationLine: 'underline', fontSize: 14 },
});
