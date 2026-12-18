import { Link } from 'expo-router';
import { BodyText } from '@/components/BodyText';
import { InkButton } from '@/components/InkButton';
import { ParchmentScreen } from '@/components/ParchmentScreen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { COPY } from '@/constants/copy';

export default function DetailsScreen() {
  return <ParchmentScreen contentStyle={{ justifyContent: 'center', gap: 18 }}>
    <ScreenTitle>{COPY.details}</ScreenTitle>
    <BodyText style={{ textAlign: 'center' }}>Store details will be available when the nearby store finder is implemented.</BodyText>
    <Link href="/compass" asChild><InkButton title="Back to compass" variant="secondary" /></Link>
  </ParchmentScreen>;
}
