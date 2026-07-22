import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';

export type ModuleCardProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  description: string;
  icon?: ReactNode;
  badge?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function ModuleCard({
  title,
  description,
  icon,
  badge,
  style,
  accessibilityLabel,
  disabled,
  ...props
}: ModuleCardProps) {
  const isDisabled = disabled ?? false;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.card,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
      {...props}>
      <View style={styles.topRow}>
        {icon ? <View style={styles.icon}>{icon}</View> : null}
        {badge ? <View style={styles.badge}>{badge}</View> : null}
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 148,
    padding: Spacing.lg,
    justifyContent: 'space-between',
    gap: Spacing.lg,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.xl,
    shadowColor: Colors.light.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  pressed: {
    backgroundColor: Colors.light.softRed,
    borderColor: Colors.light.primary,
    transform: [{ scale: 0.99 }],
  },
  disabled: {
    opacity: 0.55,
  },
  topRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  icon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.softRed,
    borderRadius: Radius.md,
  },
  badge: {
    minHeight: 28,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.softYellow,
    borderRadius: Radius.pill,
  },
  copy: {
    gap: Spacing.xs,
  },
  title: {
    color: Colors.light.textPrimary,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  description: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
});
