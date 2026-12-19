import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { COPY } from '@/constants/copy';
import { FONT_FAMILY } from '@/theme/fonts';
import { useTheme } from '@/theme/useTheme';

/**
 * Purely decorative pirate map motif for Store Details ("The Chart").
 * Contains no geographic data, real place markers, or route.
 */
export function TreasureIllustration({ width, height = 250 }: { width: number; height?: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={COPY.accessibility.treasureIllustration}
      style={[
        styles.container,
        { width, height, backgroundColor: colors.dial, borderColor: colors.ink },
      ]}
    >
      <Svg width={width} height={height} viewBox="0 0 346 250" preserveAspectRatio="xMidYMid slice">
        {/* Sea background band */}
        <Rect x="0" y="0" width="346" height="250" fill={colors.sea} />

        {/* Subtle wave lines */}
        <Path
          d="M16 42 Q32 34 48 42 T80 42 T112 42"
          fill="none"
          stroke={colors.inkMuted}
          strokeWidth="1.5"
          opacity="0.45"
        />
        <Path
          d="M238 58 Q254 50 270 58 T302 58 T334 58"
          fill="none"
          stroke={colors.inkMuted}
          strokeWidth="1.5"
          opacity="0.45"
        />
        <Path
          d="M22 208 Q38 200 54 208 T86 208 T118 208"
          fill="none"
          stroke={colors.inkMuted}
          strokeWidth="1.5"
          opacity="0.45"
        />
        <Path
          d="M226 218 Q242 210 258 218 T290 218 T322 218"
          fill="none"
          stroke={colors.inkMuted}
          strokeWidth="1.5"
          opacity="0.45"
        />

        {/* Decorative island silhouette */}
        <Path
          d="M78 148 C62 124, 72 86, 108 72 C142 58, 178 48, 212 64 C248 80, 282 106, 276 142 C270 176, 232 192, 192 186 C152 180, 96 176, 78 148 Z"
          fill={colors.panel}
          stroke={colors.ink}
          strokeWidth="3"
        />
        {/* Inner coastal contour */}
        <Path
          d="M94 142 C82 124, 92 98, 118 86 C146 74, 176 66, 204 78 C232 90, 258 110, 254 136 C250 162, 220 172, 188 168 C154 164, 108 162, 94 142 Z"
          fill="none"
          stroke={colors.inkMuted}
          strokeWidth="1.5"
          strokeDasharray="4 4"
          opacity="0.65"
        />

        {/* Decorative flourishes (not a route) */}
        <Path
          d="M112 138 Q138 110 162 134 T214 114"
          fill="none"
          stroke={colors.ink}
          strokeWidth="2.5"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />

        {/* Little stylized waves / hill peaks */}
        <Path
          d="M126 112 L138 92 L150 112 M138 112 L148 96 L158 112"
          fill="none"
          stroke={colors.inkMuted}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Stylized bottle / X motif */}
        <Circle cx="218" cy="112" r="22" fill="none" stroke={colors.red} strokeWidth="2.5" strokeDasharray="4 4" />
        <Path
          d="M206 100 L230 124 M230 100 L206 124"
          stroke={colors.red}
          strokeWidth="7"
          strokeLinecap="round"
        />

        {/* Corner compass rose ornament */}
        <Circle cx="52" cy="190" r="26" fill={colors.dial} stroke={colors.ink} strokeWidth="2" />
        <Path d="M52 167 L57 185 L75 190 L57 195 L52 213 L47 195 L29 190 L47 185 Z" fill={colors.ink} />
        <Circle cx="52" cy="190" r="4" fill={colors.gold} stroke={colors.ink} strokeWidth="1.5" />
        <SvgText x="52" y="160" fill={colors.ink} fontFamily={FONT_FAMILY.display} fontSize="13" textAnchor="middle">
          N
        </SvgText>

        {/* Frame corner flourishes */}
        <Line x1="12" y1="12" x2="36" y2="12" stroke={colors.ink} strokeWidth="2" />
        <Line x1="12" y1="12" x2="12" y2="36" stroke={colors.ink} strokeWidth="2" />
        <Line x1="334" y1="12" x2="310" y2="12" stroke={colors.ink} strokeWidth="2" />
        <Line x1="334" y1="12" x2="334" y2="36" stroke={colors.ink} strokeWidth="2" />
        <Line x1="12" y1="238" x2="36" y2="238" stroke={colors.ink} strokeWidth="2" />
        <Line x1="12" y1="238" x2="12" y2="214" stroke={colors.ink} strokeWidth="2" />
        <Line x1="334" y1="238" x2="310" y2="238" stroke={colors.ink} strokeWidth="2" />
        <Line x1="334" y1="238" x2="334" y2="214" stroke={colors.ink} strokeWidth="2" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 3,
    borderRadius: 6,
    overflow: 'hidden',
    alignSelf: 'center',
  },
});
