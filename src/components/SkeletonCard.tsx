/**
 * SkeletonCard — shimmer placeholder while events load.
 * Port of Flutter SkeletonCard widget.
 *
 * Consumer-grade redesign:
 * - Native card shadow and subtle border
 * - Linear left-to-right shimmer sweep via Animated.Value + translateX interpolation
 */

import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Gap, Radius, Shadow, useTheme } from '@/lib/theme';

export function SkeletonCard() {
  const { colors } = useTheme();
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 1300,
        useNativeDriver: true,
      }),
    );
    anim.start();
    return () => anim.stop();
  }, [shimmer]);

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
    <View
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
      <Bar width={180} height={16} />
      <View style={{ height: Gap.xs }} />
      {/* location */}
      <Bar width={220} height={16} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Gap.md,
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
