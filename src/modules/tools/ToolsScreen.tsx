import { SymbolView } from 'expo-symbols';
import { Link, type Href } from 'expo-router';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { ModuleCard } from '@/components/modules/ModuleCard';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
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

type ToolSection = {
  id: string;
  title: string;
  description: string;
  items: ToolItem[];
};

const TOOL_SECTIONS: ToolSection[] = [
  {
    id: 'daily-life',
    title: 'Daily Life',
    description: 'Start here for everyday tasks like trash, money, moving in, and emergencies.',
    items: [
      {
        id: 'garbage',
        title: 'Garbage Helper',
        description: 'Check sample trash rules and see the next collection day.',
        href: '/garbage' as Href,
        status: 'ready',
        icon: {
          name: { ios: 'trash.fill', android: 'delete', web: 'delete' },
          fallback: '♻',
        },
      },
      {
        id: 'emergency',
        title: 'Emergency Guide',
        description: 'Keep 110, 119, contacts, and emergency prep in one place.',
        href: '/emergency' as Href,
        status: 'ready',
        icon: {
          name: { ios: 'cross.case.fill', android: 'emergency', web: 'emergency' },
          fallback: '!',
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
    ],
  },
  {
    id: 'japanese-help',
    title: 'Japanese Help',
    description: 'Simple help for speaking, reading, and handling everyday forms.',
    items: [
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
        description: 'Generate or choose simple Japanese phrases for daily situations.',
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
        description: 'Get local sample help, with optional Gemini text or image analysis.',
        href: '/document' as Href,
        status: 'ready',
        icon: {
          name: { ios: 'doc.text.fill', android: 'description', web: 'description' },
          fallback: '文',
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
    ],
  },
  {
    id: 'ai-helpers',
    title: 'AI Helpers',
    description: 'Mock or Gemini-powered helpers for text, image, and phrase support.',
    items: [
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
    ],
  },
  {
    id: 'safety-settings',
    title: 'Safety & Settings',
    description: 'Account, privacy, and app controls that keep the app safe and easy to manage.',
    items: [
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
    ],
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

function ToolSectionCard({ section }: { section: ToolSection }) {
  return (
    <View style={styles.section}>
      <SectionHeader title={section.title} description={section.description} />
      <View style={styles.toolGrid}>
        {section.items.map((tool) => {
          const isReady = tool.status === 'ready';
          const cardStyle = StyleSheet.flatten([
            styles.toolCard,
            section.id === 'daily-life' && styles.priorityCard,
            section.id === 'safety-settings' && styles.comingSoonCard,
          ]);
          const card = (
            <ModuleCard
              key={tool.id}
              title={tool.title}
              description={tool.description}
              icon={<ToolSymbol icon={tool.icon} />}
              badge={
                <StatusBadge
                  label={isReady ? 'Ready' : 'Coming soon'}
                  tone={isReady ? 'success' : 'neutral'}
                />
              }
              disabled={!isReady}
              accessibilityHint={isReady ? `Opens ${tool.title}` : `${tool.title} is coming soon`}
              style={cardStyle}
            />
          );

          return isReady && tool.href ? (
            <Link key={tool.id} href={tool.href} asChild>
              {card}
            </Link>
          ) : (
            <View key={tool.id}>{card}</View>
          );
        })}
      </View>
    </View>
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
          Practical helpers for everyday life in Japan, organized by what you need first.
        </Text>
      </View>

      <InfoBanner
        title="Local-first tools"
        description="Ready tools use mock or on-device data first. AI-powered results are labeled clearly."
      />

      {TOOL_SECTIONS.map((section) => (
        <ToolSectionCard key={section.id} section={section} />
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    paddingTop: Platform.select({ web: 96, default: Spacing.lg }),
    paddingBottom: Spacing.xxl + 80,
    gap: Spacing.lg,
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
  priorityCard: {
    flexBasis: 156,
  },
  comingSoonCard: {
    opacity: 0.82,
  },
  symbolFallback: {
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
});
