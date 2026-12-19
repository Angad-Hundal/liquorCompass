import { ActionSheetIOS, Linking, Platform } from 'react-native';
import { COPY } from '@/constants/copy';
import type { LatLng } from '@/utils/types';

export function buildAppleMapsUrl(destination: LatLng): string {
  return `http://maps.apple.com/?daddr=${destination.lat},${destination.lng}&dirflg=w`;
}

export function buildGoogleMapsUrl(destination: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}&travelmode=walking`;
}

export async function openDirections(destination: LatLng): Promise<void> {
  const googleUrl = buildGoogleMapsUrl(destination);

  if (Platform.OS === 'ios') {
    const appleUrl = buildAppleMapsUrl(destination);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: COPY.mapsSheetTitle,
        options: [COPY.mapsApple, COPY.mapsGoogle, COPY.cancel],
        cancelButtonIndex: 2,
      },
      (buttonIndex) => {
        if (buttonIndex === 0) void Linking.openURL(appleUrl);
        if (buttonIndex === 1) void Linking.openURL(googleUrl);
      },
    );
    return;
  }

  await Linking.openURL(googleUrl);
}
