import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Slot, usePathname, useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';

import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';

type TabIcon = {
  name: SymbolViewProps['name'];
  fallback: string;
};

type AppTab = {
  label: string;
  href: Href;
  match: string;
  icon: TabIcon;
};

const TABS: AppTab[] = [
  {
    label: 'Home',
    href: '/' as Href,
    match: '/',
    icon: {
      name: { ios: 'house.fill', android: 'home', web: 'home' },
      fallback: 'H',
    },
  },
  {
    label: 'Tools',
    href: '/tools' as Href,
    match: '/tools',
    icon: {
      name: { ios: 'square.grid.2x2.fill', android: 'apps', web: 'apps' },
      fallback: 'T',
    },
  },
  {
    label: 'Saved',
    href: '/saved' as Href,
    match: '/saved',
    icon: {
      name: { ios: 'bookmark.fill', android: 'bookmark', web: 'bookmark' },
      fallback: 'S',
    },
  },
  {
    label: 'Settings',
    href: '/settings' as Href,
    match: '/settings',
    icon: {
      name: { ios: 'gearshape.fill', android: 'settings', web: 'settings' },
      fallback: 'G',
    },
  },
];

function TabSymbol({ icon, color }: { icon: TabIcon; color: string }) {
  return (
    <SymbolView
      name={icon.name}
      fallback={<Text style={[styles.symbolFallback, { color }]}>{icon.fallback}</Text>}
      size={18}
      tintColor={color}
    />
  );
}

export default function AppTabsBase() {
  const pathname = usePathname();
  const router = useRouter();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const isTabRoute = TABS.some((tab) => {
    if (tab.match === '/') {
      return pathname === '/';
    }

    return pathname === tab.match || pathname.startsWith(`${tab.match}/`);
  });

  return (
    <View style={styles.root}>
      <Slot />
      {isTabRoute ? (
        <View pointerEvents="box-none" style={styles.tabBarContainer}>
          <View
            style={[
              styles.tabBar,
              {
                backgroundColor: colors.backgroundElement,
                borderColor: colors.border,
              },
            ]}>
            {TABS.map((tab) => {
              const isActive = pathname === tab.match;
              const contentColor = isActive ? colors.card : colors.primary;

              return (
                <Pressable
                  aria-current={isActive ? 'page' : undefined}
                  key={tab.match}
                  accessibilityLabel={tab.label}
                  accessibilityRole="link"
                  accessibilityState={{ selected: isActive }}
                  onPress={() => router.push(tab.href)}
                  style={({ pressed }) => [
                    styles.tabButton,
                    isActive && [styles.tabButtonActive, { backgroundColor: colors.primary }],
                    pressed && styles.pressed,
                  ]}>
                  <TabSymbol icon={tab.icon} color={contentColor} />
                  {isActive ? (
                    <Text style={[styles.tabLabel, { color: contentColor }]}>{tab.label}</Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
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
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    padding: Spacing.xs,
    borderRadius: Radius.pill,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 4,
  },
  tabButton: {
    width: 44,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  tabButtonActive: {
    width: 'auto',
    minWidth: 94,
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
  },
  pressed: {
    opacity: 0.72,
  },
  tabLabel: {
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
  },
  symbolFallback: {
    fontSize: FontSize.sm,
    lineHeight: 18,
    fontWeight: '800',
  },
});
