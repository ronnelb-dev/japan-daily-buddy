import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';

export type StatusBadgeTone = 'neutral' | 'success' | 'warning' | 'info' | 'accent';

export function StatusBadge({
  label,
  tone = 'neutral',
  style,
}: {
  label: string;
  tone?: StatusBadgeTone;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = toneStyles[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.backgroundColor }, style]}>
      <Text style={[styles.label, { color: palette.color }]}>{label}</Text>
    </View>
  );
}

const toneStyles = {
  neutral: { backgroundColor: Colors.light.softBlue, color: Colors.light.textSecondary },
  success: { backgroundColor: Colors.light.softGreen, color: Colors.light.success },
  warning: { backgroundColor: Colors.light.softYellow, color: Colors.light.warning },
  info: { backgroundColor: Colors.light.softBlue, color: '#3B82F6' },
  accent: { backgroundColor: Colors.light.softRed, color: Colors.light.primary },
} as const;

const styles = StyleSheet.create({
  badge: {
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.pill,
  },
  label: {
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
  },
});
