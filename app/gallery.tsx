import { View } from 'react-native';
import { Badge } from '@/components/Badge';
import { BodyText } from '@/components/BodyText';
import { InkButton } from '@/components/InkButton';
import { ParchmentScreen } from '@/components/ParchmentScreen';
import { ScrollCard } from '@/components/ScrollCard';
import { ScreenTitle } from '@/components/ScreenTitle';

export default function GalleryScreen() {
  return <ParchmentScreen scroll contentStyle={{ gap: 18 }}>
    <ScreenTitle>Component gallery</ScreenTitle>
    <ScrollCard><ScreenTitle size="h2">ScrollCard</ScreenTitle><BodyText>Themed card sample.</BodyText></ScrollCard>
    <View style={{ gap: 8 }}><InkButton title="Primary button" /><InkButton title="Secondary button" variant="secondary" /><InkButton title="Disabled button" disabled /><InkButton title="Loading button" loading /></View>
    <View style={{ gap: 8, alignItems: 'center' }}><Badge kind="open" /><Badge kind="closed" /><Badge kind="unknown" /></View>
    <BodyText>Use Captain&apos;s Quarters to preview Day, Night, and System themes.</BodyText>
  </ParchmentScreen>;
}
