import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';

export type AppButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger';

export type AppButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  children: ReactNode;
  variant?: AppButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

const variantStyles = {
  primary: {
    container: {
      backgroundColor: Colors.light.primary,
      borderColor: Colors.light.primary,
    },
    pressed: { backgroundColor: Colors.light.primaryPressed },
    text: { color: Colors.light.card },
    spinner: Colors.light.card,
  },
  secondary: {
    container: {
      backgroundColor: Colors.light.secondary,
      borderColor: Colors.light.secondary,
    },
    pressed: { backgroundColor: Colors.light.secondaryPressed },
    text: { color: Colors.light.textPrimary },
    spinner: Colors.light.textPrimary,
  },
  outline: {
    container: {
      backgroundColor: Colors.light.card,
      borderColor: Colors.light.border,
    },
    pressed: { backgroundColor: Colors.light.softRed },
    text: { color: Colors.light.textPrimary },
    spinner: Colors.light.primary,
  },
  danger: {
    container: {
      backgroundColor: Colors.light.danger,
      borderColor: Colors.light.danger,
    },
    pressed: { backgroundColor: '#D93636' },
    text: { color: Colors.light.card },
    spinner: Colors.light.card,
  },
} as const;

export function AppButton({
  children,
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  style,
  accessibilityLabel,
  ...props
}: AppButtonProps) {
  const isDisabled = disabled || loading;
  const variantStyle = variantStyles[variant];
  const derivedLabel = typeof children === 'string' ? children : undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? derivedLabel}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        variantStyle.container,
        fullWidth && styles.fullWidth,
        pressed && !isDisabled && variantStyle.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
      {...props}>
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={variantStyle.spinner} size="small" />
        ) : (
          <>
            {leftIcon ? <View style={styles.icon}>{leftIcon}</View> : null}
            <Text style={[styles.label, variantStyle.text]}>{children}</Text>
            {rightIcon ? <View style={styles.icon}>{rightIcon}</View> : null}
          </>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.55,
  },
  content: {
    minHeight: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  label: {
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '600',
    textAlign: 'center',
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
