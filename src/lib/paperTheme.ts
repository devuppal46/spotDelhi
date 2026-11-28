import { configureFonts, MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';
import { DarkColors, Fonts, LightColors } from '@/lib/theme';

/** Keep Paper and existing screens on the same semantic palette. */
function createPaperTheme(dark: boolean): MD3Theme {
  const base = dark ? MD3DarkTheme : MD3LightTheme;
  const colors = dark ? DarkColors : LightColors;
  const inverse = dark ? LightColors : DarkColors;
  const fonts = configureFonts({ config: { fontFamily: Fonts.body, fontWeight: '400' } });
  return {
    ...base,
    roundness: 3,
    fonts: {
      ...fonts,
      titleLarge: { ...fonts.titleLarge, fontFamily: Fonts.bodySemiBold },
      titleMedium: { ...fonts.titleMedium, fontFamily: Fonts.bodySemiBold },
      labelLarge: { ...fonts.labelLarge, fontFamily: Fonts.bodySemiBold },
      labelMedium: { ...fonts.labelMedium, fontFamily: Fonts.bodyMedium },
      labelSmall: { ...fonts.labelSmall, fontFamily: Fonts.bodyMedium },
    },
    colors: {
      ...base.colors,
      primary: colors.accent, onPrimary: colors.onAccent,
      primaryContainer: colors.skeletonHighlight, onPrimaryContainer: colors.accent,
      secondary: colors.onSurfaceVariant, onSecondary: colors.card,
      secondaryContainer: colors.skeletonHighlight, onSecondaryContainer: colors.onSurface,
      tertiary: colors.accent, onTertiary: colors.onAccent,
      tertiaryContainer: colors.skeletonHighlight, onTertiaryContainer: colors.onSurface,
      background: colors.surface, onBackground: colors.onSurface,
      surface: colors.card, onSurface: colors.onSurface,
      surfaceVariant: colors.skeletonHighlight, onSurfaceVariant: colors.onSurfaceVariant,
      surfaceDisabled: colors.skeleton, onSurfaceDisabled: colors.onSurfaceVariant,
      outline: colors.outlineVariant, outlineVariant: colors.cardBorder,
      error: colors.error, onError: base.colors.onError,
      inverseSurface: inverse.card, inverseOnSurface: inverse.onSurface,
      inversePrimary: inverse.accent,
      shadow: colors.shadowColor, scrim: colors.shadowColor, backdrop: colors.overlay,
      elevation: {
        level0: 'transparent', level1: colors.card, level2: colors.skeletonHighlight,
        level3: colors.skeletonHighlight, level4: colors.skeletonHighlight, level5: colors.skeletonHighlight,
      },
    },
  };
}

export const paperLightTheme = createPaperTheme(false);
export const paperDarkTheme = createPaperTheme(true);
