import { Children, useEffect, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { tokens } from '../theme/tokens';
import { useSpringTo } from '../ui/motion';

type StepPagerProps = {
  /** Which child is showing: 0 for the first. */
  step: number;
  /** One child per step. */
  children: ReactNode;
};

/**
 * Steps laid side by side, one screen wide each, with only one in view. Changing `step` slides the
 * row sideways on the "arrive" spring; it snaps with reduce motion on. Only a transform moves.
 * Every step stays mounted, so what was typed in one is still there when you come back.
 */
export function StepPager({ step, children }: StepPagerProps) {
  const { width } = useWindowDimensions();
  const panels = Children.toArray(children);

  const position = useSharedValue(step);
  const springTo = useSpringTo();

  useEffect(() => {
    position.value = springTo(step, tokens.motion.arrive);
  }, [step, position, springTo]);

  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -position.value * width }],
  }));

  return (
    <View style={styles.viewport}>
      <Animated.View
        style={[styles.track, { width: width * panels.length }, trackStyle]}
        testID="step-pager-track"
      >
        {panels.map((panel, index) => {
          const showing = index === step;
          // A step out of sight must not be read out or touched, even though it is still mounted.
          return (
            <View
              accessibilityElementsHidden={!showing}
              importantForAccessibility={showing ? 'auto' : 'no-hide-descendants'}
              key={index}
              pointerEvents={showing ? 'auto' : 'none'}
              style={{ width }}
              testID={`step-panel-${index}`}
            >
              {panel}
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Clips the steps that are waiting beside the one in view.
  viewport: { flex: 1, overflow: 'hidden' },
  track: { flex: 1, flexDirection: 'row', alignSelf: 'flex-start' },
});
