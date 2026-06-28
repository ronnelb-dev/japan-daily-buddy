import { Link, Slot, usePathname, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';

import { Colors, FontSize, MaxContentWidth, Radius, Spacing } from '@/constants/theme';

const MODULE_ROUTES = new Set([
  '/emergency',
  '/move-in',
  '/expenses',
  '/garbage',
  '/clinic',
  '/conversation',
  '/work-phrases',
  '/document',
  '/grocery',
]);

const TABS: { label: string; href: Href; match: string }[] = [
  { label: 'Home', href: '/' as Href, match: '/' },
  { label: 'Tools', href: '/tools' as Href, match: '/tools' },
  { label: 'Saved', href: '/saved' as Href, match: '/saved' },
  { label: 'Settings', href: '/settings' as Href, match: '/settings' },
];

export default function AppTabsBase() {
  const pathname = usePathname();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const shouldHideTabs = MODULE_ROUTES.has(pathname);

  return (
    <View style={styles.root}>
      <Slot />
      {shouldHideTabs ? null : (
        <View pointerEvents="box-none" style={styles.tabBarContainer}>
          <View style={[styles.tabBar, { backgroundColor: colors.backgroundElement }]}>
            <Text style={[styles.brandText, { color: colors.text }]}>Japan Daily Buddy</Text>
            <View style={styles.tabList}>
              {TABS.map((tab) => {
                const isActive = pathname === tab.match;

                return (
                  <Link key={tab.match} href={tab.href} asChild>
                    <Pressable
                      accessibilityRole="link"
                      accessibilityState={{ selected: isActive }}
                      style={({ pressed }) => [
                        styles.tabButton,
                        { backgroundColor: isActive ? colors.backgroundSelected : colors.card },
                        pressed && styles.pressed,
                      ]}>
                      <Text
                        style={[
                          styles.tabLabel,
                          { color: isActive ? colors.textPrimary : colors.textSecondary },
                        ]}>
                        {tab.label}
                      </Text>
                    </Pressable>
                  </Link>
                );
              })}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  tabBarContainer: {
    position: 'absolute',
    right: 0,
    bottom: Spacing.lg,
    left: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
  },
  tabBar: {
    width: '100%',
    maxWidth: MaxContentWidth,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.sm,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.light.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  brandText: {
    flex: 1,
    paddingLeft: Spacing.sm,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
  },
  tabList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: Spacing.xs,
  },
  tabButton: {
    minHeight: 40,
    minWidth: 72,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
  },
  pressed: {
    opacity: 0.72,
  },
  tabLabel: {
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
  },
});
