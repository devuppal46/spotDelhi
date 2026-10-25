/**
 * SkeletonCard — shimmer placeholder while events load.
 * Port of Flutter SkeletonCard widget.
 */

import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Gap, Radius, useTheme } from '@/lib/theme';

export function SkeletonCard() {
  const { colors, dark } = useTheme();
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [shimmer]);

  const opacity = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [0.4, 0.85],
  });

  const baseColor = dark ? '#3A3530' : '#E8E1D8';

  function Bar({ width, height }: { width: number | `${number}%`; height: number }) {
    return (
      <Animated.View
        style={[
          styles.bar,
          {
            width,
            height,
            backgroundColor: baseColor,
            opacity,
          },
        ]}
      />
    );
  }

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.outlineVariant,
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
  },
  bar: {
    borderRadius: Radius.sm,
  },
});
