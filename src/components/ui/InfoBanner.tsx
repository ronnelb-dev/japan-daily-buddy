import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';

export type InfoBannerVariant = 'info' | 'success' | 'warning' | 'danger';

export type InfoBannerProps = {
  variant?: InfoBannerVariant;
  title: string;
  description?: string;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const variantStyles = {
  info: {
    backgroundColor: Colors.light.softBlue,
    accentColor: '#3B82F6',
    label: 'Info',
  },
  success: {
    backgroundColor: Colors.light.softGreen,
    accentColor: Colors.light.success,
    label: 'Success',
  },
  warning: {
    backgroundColor: Colors.light.softYellow,
    accentColor: Colors.light.warning,
    label: 'Reminder',
  },
  danger: {
    backgroundColor: Colors.light.softRed,
    accentColor: Colors.light.danger,
    label: 'Important',
  },
} as const;

export function InfoBanner({
  variant = 'info',
  title,
  description,
  icon,
  style,
  testID,
}: InfoBannerProps) {
  const variantStyle = variantStyles[variant];

  return (
    <View
      accessibilityRole={variant === 'danger' ? 'alert' : undefined}
      style={[
        styles.container,
        {
          backgroundColor: variantStyle.backgroundColor,
          borderLeftColor: variantStyle.accentColor,
        },
        style,
      ]}
      testID={testID}>
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <View style={styles.copy}>
        <Text style={[styles.status, { color: variantStyle.accentColor }]}>
          {variantStyle.label}
        </Text>
        <Text style={styles.title}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: Spacing.lg,
    gap: Spacing.md,
    borderLeftWidth: 4,
    borderRadius: Radius.md,
  },
  icon: {
    minWidth: 24,
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: Spacing.xs,
  },
  status: {
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  title: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 21,
    fontWeight: '600',
  },
  description: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
});
