import { useEffect, useRef } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { BodyText } from '@/components/BodyText';
import { InkButton } from '@/components/InkButton';
import { ScreenTitle } from '@/components/ScreenTitle';
import { CALIBRATION_DISMISS_MS } from '@/constants/config';
import { COPY } from '@/constants/copy';
import { useTheme } from '@/theme/useTheme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const FIGURE_EIGHT_PATH =
  'M 120 55 C 155 15, 220 15, 220 55 C 220 95, 155 95, 120 55 C 85 15, 20 15, 20 55 C 20 95, 85 95, 120 55 Z';

interface Props {
  visible: boolean;
  needsCalibration: boolean;
  onDismiss: () => void;
}

export function CalibrationSheet({ visible, needsCalibration, onDismiss }: Props) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const dashOffset = useSharedValue(0);
  const dismissTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible || reducedMotion) {
      dashOffset.value = 0;
      return;
    }
    dashOffset.value = withRepeat(
      withTiming(-520, { duration: 2_600, easing: Easing.linear }),
      -1,
      false,
    );
  }, [dashOffset, reducedMotion, visible]);

  useEffect(() => {
    if (dismissTimer.current) {
      clearTimeout(dismissTimer.current);
      dismissTimer.current = null;
    }
    if (visible && !needsCalibration) {
      dismissTimer.current = setTimeout(() => {
        onDismiss();
      }, CALIBRATION_DISMISS_MS);
    }
    return () => {
      if (dismissTimer.current) {
        clearTimeout(dismissTimer.current);
        dismissTimer.current = null;
      }
    };
  }, [needsCalibration, onDismiss, visible]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: dashOffset.value,
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      onRequestClose={onDismiss}
    >
      <View style={[styles.backdrop, { backgroundColor: colors.scrim }]}>
        <Pressable style={styles.dismissArea} onPress={onDismiss} accessibilityLabel={COPY.states.done} />
        <View style={[styles.sheet, { backgroundColor: colors.panel, borderColor: colors.ink }]}>
          <ScreenTitle size="h2">{COPY.states.calibrationTitle}</ScreenTitle>
          <View
            accessible
            accessibilityLabel={COPY.accessibility.calibrationFigureEight}
            style={styles.figureWrap}
          >
            <Svg width={240} height={110} viewBox="0 0 240 110">
              <Path
                d={FIGURE_EIGHT_PATH}
                fill="none"
                stroke={colors.dial}
                strokeWidth="10"
                strokeLinecap="round"
              />
              <Path
                d={FIGURE_EIGHT_PATH}
                fill="none"
                stroke={colors.inkMuted}
                strokeWidth="2"
                strokeDasharray="6 6"
              />
              <AnimatedPath
                d={FIGURE_EIGHT_PATH}
                fill="none"
                stroke={colors.red}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray="70 450"
                animatedProps={animatedProps}
              />
            </Svg>
          </View>
          <BodyText style={styles.body}>{COPY.states.calibrationBody}</BodyText>
          <InkButton title={COPY.states.done} onPress={onDismiss} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 32,
    gap: 16,
    minHeight: 300,
    justifyContent: 'center',
  },
  figureWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  body: {
    textAlign: 'center',
  },
});
