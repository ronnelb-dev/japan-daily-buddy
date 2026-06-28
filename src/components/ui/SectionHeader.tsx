import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Colors, FontSize, Spacing } from '@/constants/theme';

export type SectionHeaderProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function SectionHeader({
  title,
  description,
  action,
  style,
  testID,
}: SectionHeaderProps) {
  return (
    <View style={[styles.container, style]} testID={testID}>
      <View style={styles.copy}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  copy: {
    flex: 1,
    gap: Spacing.xs,
  },
  title: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '600',
  },
  description: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  action: {
    minHeight: 44,
    justifyContent: 'center',
  },
});
