import React, { forwardRef } from 'react';
import { StyleSheet, TextInput as NativeInput, type TextInputProps } from 'react-native';
import { TextInput as PaperInput } from 'react-native-paper';
import { Typography, ButtonHeight, Fonts, Gap, Radius, useTheme } from '@/lib/theme';

/** Paper manages focus and error outlines; screens retain their labels and validation. */
export const FormInput = forwardRef<React.ElementRef<typeof NativeInput>, TextInputProps & { invalid?: boolean }>(
  function FormInput({ style, invalid, editable, ...props }, ref) {
    const { colors } = useTheme();
    const flattened = StyleSheet.flatten(style) ?? {};
    return <PaperInput {...props}
      render={inputProps => <NativeInput {...inputProps} ref={node => {
        // Paper 5 types still use the pre-RN-0.88 TextInput instance alias.
        inputProps.ref(node as unknown as Parameters<typeof inputProps.ref>[0]);
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      }} />} mode="outlined" error={invalid} editable={editable}
      textColor={colors.onSurface} placeholderTextColor={colors.onSurfaceVariant}
      cursorColor={colors.accent} selectionColor={colors.accent} outlineColor={colors.outlineVariant} activeOutlineColor={colors.accent}
      outlineStyle={styles.outline}
      style={[style, { backgroundColor: flattened.backgroundColor ?? colors.card, borderWidth: 0, paddingHorizontal: 0, paddingVertical: 0 }]}
      contentStyle={[styles.content, {
        fontFamily: flattened.fontFamily ?? Fonts.body,
        fontSize: flattened.fontSize ?? Typography.body.fontSize,
        textAlign: flattened.textAlign,
        letterSpacing: flattened.letterSpacing,
        minHeight: flattened.minHeight ?? ButtonHeight,
      }]} />;
  },
);
const styles = StyleSheet.create({
  outline: { borderRadius: Radius.md },
  content: { paddingHorizontal: Gap.md, paddingVertical: Gap.control },
});
