/** Event-shaped loading placeholder; respects system reduced-motion settings. */

import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Gap, Radius, Shadow, useTheme } from '@/lib/theme';

export function SkeletonCard() {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) return;
    const anim = Animated.loop(
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 1300,
        useNativeDriver: true,
      }),
    );
    anim.start();
    return () => anim.stop();
  }, [shimmer, reducedMotion]);

  const translateX = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [-150, 350],
  });

  function Bar({ width, height }: { width: number | `${number}%`; height: number }) {
    return (
      <View
        style={[
          styles.bar,
          {
            width,
            height,
            backgroundColor: colors.skeleton,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.shimmerHighlight,
            {
              backgroundColor: colors.skeletonHighlight,
              transform: [{ translateX }],
            },
          ]}
        />
      </View>
    );
  }

  return (
    <View accessibilityLabel="Loading events" accessibilityState={{ busy: true }} accessible
      style={[
        styles.card,
        Shadow.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.cardBorder,
        },
      ]}
    >
      <View style={{ flexDirection: 'row', gap: Gap.md }}>
        <View style={{ width: 48, gap: Gap.sm }}><Bar width={40} height={14} /><Bar width={40} height={40} /><Bar width={40} height={14} /></View>
        <View style={{ flex: 1, gap: Gap.sm }}>
          <Bar width={90} height={16} />
          <Bar width={'100%'} height={24} />
          <Bar width={'80%'} height={24} />
          <Bar width={'75%'} height={16} />
          <Bar width={'90%'} height={16} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Gap.lg,
    minHeight: 190,
    overflow: 'hidden',
  },
  bar: {
    borderRadius: Radius.sm,
    overflow: 'hidden',
    position: 'relative',
  },
  shimmerHighlight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 100,
    opacity: 0.8,
  },
});
