import React, { useEffect } from 'react';
import { Platform, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { normalize, novaTheme } from '../theme';

export const BlinkingCursor = React.memo(() => {
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(0, { duration: 500 }), -1, true);
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return <Animated.View style={[styles.cursor, animatedStyle]} />;
});

const styles = StyleSheet.create({
  cursor: {
    backgroundColor: novaTheme.text,
    height: normalize(14),
    width: normalize(2),
    transform: [{ translateY: normalize(Platform.OS === 'android' ? 2 : 0) }],
  },
});
