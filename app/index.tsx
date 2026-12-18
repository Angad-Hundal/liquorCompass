import { Redirect } from 'expo-router';
import { useSettingsStore } from '@/store/settings';

export default function IndexRoute() {
  const ageConfirmed = useSettingsStore((state) => state.ageConfirmed);
  return <Redirect href={ageConfirmed ? '/compass' : '/age-gate'} />;
}
