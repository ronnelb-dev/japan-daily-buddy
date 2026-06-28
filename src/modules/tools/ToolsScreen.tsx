import { SymbolView } from 'expo-symbols';
import { Link, type Href } from 'expo-router';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { ModuleCard } from '@/components/modules/ModuleCard';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import type { DashboardIcon } from '@/modules/dashboard/dashboard.types';

type ToolStatus = 'ready' | 'comingSoon';

type ToolItem = {
  id: string;
  title: string;
  description: string;
  href?: Href;
  status: ToolStatus;
  icon: DashboardIcon;
};

const TOOL_ITEMS: ToolItem[] = [
  {
    id: 'garbage',
    title: 'Garbage Helper',
    description: 'Check sample sorting rules and collection reminders.',
    href: '/garbage' as Href,
    status: 'ready',
    icon: {
      name: { ios: 'trash.fill', android: 'delete', web: 'delete' },
      fallback: '♻',
    },
  },
  {
    id: 'expenses',
    title: 'Expense Tracker',
    description: 'Track daily spending and review weekly or monthly totals.',
    href: '/expenses' as Href,
    status: 'ready',
    icon: {
      name: { ios: 'yensign.circle.fill', android: 'payments', web: 'payments' },
      fallback: '¥',
    },
  },
  {
    id: 'emergency',
    title: 'Emergency Guide',
    description: 'Find 110, 119, important contacts, and emergency-bag prep.',
    href: '/emergency' as Href,
    status: 'ready',
    icon: {
      name: { ios: 'cross.case.fill', android: 'emergency', web: 'emergency' },
      fallback: '!',
    },
  },
  {
    id: 'move-in',
    title: 'Move-in Checklist',
    description: 'Follow practical setup tasks for your first weeks in Japan.',
    href: '/move-in' as Href,
    status: 'ready',
    icon: {
      name: { ios: 'checklist', android: 'checklist', web: 'checklist' },
      fallback: '✓',
    },
  },
  {
    id: 'clinic',
    title: 'Clinic Helper',
    description: 'Use Japanese phrases for symptoms, medicine, and appointments.',
    href: '/clinic' as Href,
    status: 'ready',
    icon: {
      name: { ios: 'cross.case.fill', android: 'medical_services', web: 'medical_services' },
      fallback: '医',
    },
  },
  {
    id: 'conversation',
    title: 'Conversation Helper',
    description: 'Generate or choose simple Japanese phrases for daily-life situations.',
    href: '/conversation' as Href,
    status: 'ready',
    icon: {
      name: { ios: 'message.fill', android: 'chat', web: 'chat' },
      fallback: '会',
    },
  },
  {
    id: 'document',
    title: 'Document Helper',
    description: 'Paste Japanese text and get a safe mock summary.',
    href: '/document' as Href,
    status: 'ready',
    icon: {
      name: { ios: 'doc.text.fill', android: 'description', web: 'description' },
      fallback: '文',
    },
  },
  {
    id: 'train-pass',
    title: 'Train Pass Helper',
    description: 'Compare commute costs and pass value for regular routes.',
    status: 'comingSoon',
    icon: {
      name: { ios: 'tram.fill', android: 'train', web: 'train' },
      fallback: '電',
    },
  },
  {
    id: 'address',
    title: 'Address Formatter',
    description: 'Prepare Japanese address text for deliveries and forms.',
    status: 'comingSoon',
    icon: {
      name: { ios: 'house.fill', android: 'home', web: 'home' },
      fallback: '住',
    },
  },
  {
    id: 'grocery',
    title: 'Grocery Label',
    description: 'Understand common label words while shopping.',
    href: '/grocery' as Href,
    status: 'ready',
    icon: {
      name: {
        ios: 'basket.fill',
        android: 'local_grocery_store',
        web: 'local_grocery_store',
      },
      fallback: '買',
    },
  },
  {
    id: 'work-phrases',
    title: 'Work Phrase Practice',
    description: 'Practice useful Japanese phrases for part-time work.',
    href: '/work-phrases' as Href,
    status: 'ready',
    icon: {
      name: { ios: 'briefcase.fill', android: 'work', web: 'work' },
      fallback: '働',
    },
  },
];

function ToolSymbol({
  icon,
  color = Colors.light.primary,
  size = 22,
}: {
  icon: DashboardIcon;
  color?: string;
  size?: number;
}) {
  return (
    <SymbolView
      name={icon.name}
      fallback={<Text style={[styles.symbolFallback, { color }]}>{icon.fallback}</Text>}
      size={size}
      tintColor={color}
    />
  );
}

export function ToolsScreen() {
  return (
    <ScreenContainer contentContainerStyle={styles.screenContent}>
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Tools
        </Text>
        <Text style={styles.screenSubtitle}>
          Practical local-first helpers for everyday life in Japan.
        </Text>
      </View>

      <InfoBanner
        title="Local-first MVP"
        description="Available tools use mock or on-device data only. Future tools are labeled clearly."
      />

      <View style={styles.section}>
        <SectionHeader
          title="Everyday helpers"
          description="Open the MVP modules that are ready, or see what is coming next."
        />

        <View style={styles.toolGrid}>
          {TOOL_ITEMS.map((tool) => {
            const isReady = tool.status === 'ready';

            const card = (
              <ModuleCard
                key={tool.id}
                title={tool.title}
                description={tool.description}
                icon={<ToolSymbol icon={tool.icon} />}
                badge={<Text style={styles.badgeText}>{isReady ? 'Ready' : 'Coming soon'}</Text>}
                disabled={!isReady}
                accessibilityHint={
                  isReady ? `Opens ${tool.title}` : `${tool.title} is coming soon`
                }
                style={styles.toolCard}
              />
            );

            return isReady && tool.href ? (
              <Link key={tool.id} href={tool.href} asChild>
                {card}
              </Link>
            ) : (
              card
            );
          })}
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    paddingTop: Platform.select({ web: 96, default: Spacing.lg }),
    paddingBottom: Spacing.xxl + 80,
    gap: Spacing.xl,
  },
  titleBlock: {
    gap: Spacing.xs,
  },
  screenTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xl,
    lineHeight: 31,
    fontWeight: '700',
  },
  screenSubtitle: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  section: {
    gap: Spacing.md,
  },
  toolGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  toolCard: {
    flexGrow: 1,
    flexBasis: 150,
  },
  badgeText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
  },
  symbolFallback: {
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
});
