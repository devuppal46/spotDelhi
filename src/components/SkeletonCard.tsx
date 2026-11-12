/**
 * SkeletonCard — shimmer placeholder while events load.
 * Port of Flutter SkeletonCard widget.
 *
 * Consumer-grade redesign:
 * - Native card shadow and subtle border
 * - Linear left-to-right shimmer sweep via Animated.Value + translateX interpolation
 */

import { useReducedMotion } from '@/hooks/useReducedMotion';
import React, { useEffect, useRef } from 'react';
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
      {/* category chip placeholder */}
      <Bar width={90} height={22} />
      <View style={{ height: Gap.md }} />
      {/* title line 1 */}
      <Bar width={'100%'} height={22} />
      <View style={{ height: Gap.sm }} />
      {/* title line 2 / time */}
      <Bar width={'65%'} height={16} />
      <View style={{ height: Gap.xs }} />
      {/* location */}
      <Bar width={'80%'} height={16} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Gap.page,
    minHeight: 236,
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
