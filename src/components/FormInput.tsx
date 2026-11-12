import React, { forwardRef, useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { ButtonHeight, Fonts, Gap, Radius, useTheme } from '@/lib/theme';

/** Shared focus, selection and disabled styling; callers own labels and errors. */
export const FormInput = forwardRef<React.ElementRef<typeof TextInput>, TextInputProps & { invalid?: boolean }>(
  function FormInput({ style, invalid, onFocus, onBlur, editable, ...props }, ref) {
    const { colors } = useTheme();
    const [focused, setFocused] = useState(false);
    return <TextInput {...props} ref={ref} editable={editable}
      placeholderTextColor={colors.onSurfaceVariant} selectionColor={colors.accent}
      onFocus={event => { setFocused(true); onFocus?.(event); }}
      onBlur={event => { setFocused(false); onBlur?.(event); }}
      style={[styles.input, { color: colors.onSurface, backgroundColor: colors.card,
        borderColor: colors.outlineVariant }, style,
        focused && { borderColor: colors.accent }, invalid && { borderColor: colors.error },
        editable === false && styles.disabled]} />;
  },
);
const styles = StyleSheet.create({
  input: { minHeight: ButtonHeight, borderWidth: 1, borderRadius: Radius.md,
    paddingHorizontal: Gap.md, paddingVertical: Gap.control, fontFamily: Fonts.body, fontSize: 16 },
  disabled: { opacity: 0.6 },
});

