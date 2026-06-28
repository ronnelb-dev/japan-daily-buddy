import { forwardRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';

export type AppTextInputProps = TextInputProps & {
  label: string;
  helperText?: string;
  error?: string;
  containerStyle?: StyleProp<ViewStyle>;
};

export const AppTextInput = forwardRef<TextInput, AppTextInputProps>(function AppTextInput(
  {
    label,
    helperText,
    error,
    containerStyle,
    style,
    accessibilityLabel,
    onFocus,
    onBlur,
    ...props
  },
  ref,
) {
  const [isFocused, setIsFocused] = useState(false);
  const supportingText = error ?? helperText;

  return (
    <View style={[styles.container, containerStyle]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={supportingText}
        style={[
          styles.input,
          isFocused && styles.focused,
          error && styles.invalid,
          props.editable === false && styles.disabled,
          style,
        ]}
        placeholderTextColor={Colors.light.disabledText}
        onFocus={(event) => {
          setIsFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setIsFocused(false);
          onBlur?.(event);
        }}
        {...props}
      />
      {supportingText ? (
        <Text accessibilityRole={error ? 'alert' : undefined} style={[styles.helper, error && styles.error]}>
          {supportingText}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    gap: Spacing.sm,
  },
  label: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '600',
  },
  input: {
    minHeight: 48,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    color: Colors.light.textPrimary,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.md,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  focused: {
    borderColor: Colors.light.primary,
    borderWidth: 2,
  },
  invalid: {
    borderColor: Colors.light.danger,
  },
  disabled: {
    backgroundColor: Colors.light.background,
    color: Colors.light.disabledText,
  },
  helper: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 17,
  },
  error: {
    color: Colors.light.danger,
  },
});
