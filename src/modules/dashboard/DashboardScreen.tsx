import { SymbolView } from 'expo-symbols';
import { useRouter, useFocusEffect, type Href } from 'expo-router';
import { useCallback } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { ModuleCard } from '@/components/modules/ModuleCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { MOCK_DASHBOARD_DATA } from '@/data/mockDashboard';
import { MOCK_GARBAGE_RULES } from '@/data/mockGarbageRules';
import { MOCK_MOVE_IN_TASKS } from '@/data/mockMoveInTasks';
import { useExpenses } from '@/hooks/useExpenses';
import { useStoredState } from '@/hooks/useStoredState';
import {
  formatYen,
  getMonthlyExpenseTotal,
  getTopExpenseCategory,
  getWeeklyExpenseTotal,
} from '@/modules/expenses/expenses.utils';
import type { GarbageLocationSettings } from '@/modules/garbage/garbage.types';
import {
  GARBAGE_CATEGORY_LABELS,
  formatGarbageLocation,
  getNextGarbageReminder,
  normalizeGarbageLocation,
} from '@/modules/garbage/garbage.utils';
import type { DashboardIcon } from '@/modules/dashboard/dashboard.types';
import type { UserProfile } from '@/types/user';
import { normalizeStringArray } from '@/utils/storageNormalizers';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function formatToday() {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tokyo',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());
}

function formatDashboardGarbageLocation(location: GarbageLocationSettings) {
  return `${location.ward}, ${location.prefecture}`;
}

function DashboardSymbol({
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

const icons = {
  calendar: {
    name: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
    fallback: '日',
  },
  trash: {
    name: { ios: 'trash.fill', android: 'delete', web: 'delete' },
    fallback: '♻',
  },
  expense: {
    name: { ios: 'yensign.circle.fill', android: 'payments', web: 'payments' },
    fallback: '¥',
  },
  emergency: {
    name: { ios: 'cross.case.fill', android: 'emergency', web: 'emergency' },
    fallback: '!',
  },
  checklist: {
    name: { ios: 'checklist', android: 'checklist', web: 'checklist' },
    fallback: '✓',
  },
  address: {
    name: { ios: 'house.fill', android: 'home', web: 'home' },
    fallback: '住',
  },
} satisfies Record<string, DashboardIcon>;

const DASHBOARD_TOOL_ROUTES: Record<string, Href> = {
  clinic: '/clinic' as Href,
  conversation: '/conversation' as Href,
  document: '/document' as Href,
  grocery: '/grocery' as Href,
  garbage: '/garbage' as Href,
  'work-phrases': '/work-phrases' as Href,
};

export function DashboardScreen() {
  const data = MOCK_DASHBOARD_DATA;
  const router = useRouter();

  const { value: storedProfile, reload: reloadProfile } = useStoredState<UserProfile | null>(
    STORAGE_KEYS.USER_PROFILE,
    null,
  );
  const { value: completedMoveInIds, reload: reloadMoveInProgress } = useStoredState<string[]>(
    STORAGE_KEYS.MOVE_IN_CHECKLIST,
    [],
  );
  const {
    value: savedGarbageLocation,
    error: garbageLocationError,
    reload: reloadGarbageLocation,
  } = useStoredState<GarbageLocationSettings | null>(STORAGE_KEYS.GARBAGE_SETTINGS, null);
  const {
    expenses,
    isLoading: isLoadingExpenses,
    error: expensesError,
    reload: reloadExpenses,
  } = useExpenses();

  const safeCompletedMoveInIds = normalizeStringArray(completedMoveInIds);
  const moveInCompletedCount = MOCK_MOVE_IN_TASKS.filter((task) =>
    safeCompletedMoveInIds.includes(task.id),
  ).length;
  const progress = MOCK_MOVE_IN_TASKS.length
    ? moveInCompletedCount / MOCK_MOVE_IN_TASKS.length
    : 0;
  const weeklyExpenseTotal = getWeeklyExpenseTotal(expenses);
  const monthlyExpenseTotal = getMonthlyExpenseTotal(expenses);
  const topExpenseCategory = getTopExpenseCategory(expenses);
  const expenseCountLabel = `${expenses.length} ${expenses.length === 1 ? 'expense' : 'expenses'} saved`;
  const hasExpenses = expenses.length > 0;
  const profileGarbageLocation = normalizeGarbageLocation(storedProfile);
  const selectedGarbageLocation =
    normalizeGarbageLocation(savedGarbageLocation) ?? profileGarbageLocation;
  const { rules: garbageRules, reminder: garbageReminder } = getNextGarbageReminder(
    MOCK_GARBAGE_RULES,
    selectedGarbageLocation,
  );

  useFocusEffect(
    useCallback(() => {
      void reloadProfile();
      void reloadMoveInProgress();
      void reloadExpenses();
      void reloadGarbageLocation();
    }, [reloadExpenses, reloadGarbageLocation, reloadMoveInProgress, reloadProfile]),
  );

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent}>
      <View style={styles.greeting}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          {getGreeting()}, {storedProfile?.displayName || data.profile.displayName}
        </Text>
        <Text style={styles.screenSubtitle}>Here's what may help you today.</Text>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Today in Japan" description={formatToday()} />
        <InfoBanner
          icon={<DashboardSymbol icon={icons.calendar} color="#3B82F6" />}
          title={data.today.title}
          description={data.today.summary}
        />
      </View>

      <View style={styles.section}>
        <SectionHeader title="Today's reminders" />
        <AppCard style={styles.trashReminderCard}>
          {garbageLocationError ? (
            <Text style={styles.cardDescription}>
              Trash reminder settings could not be loaded right now.
            </Text>
          ) : null}

          {!selectedGarbageLocation ? (
            <EmptyState
              title="Choose your city/ward to see sample trash reminders."
              action={
                <AppButton
                  fullWidth
                  variant="outline"
                  onPress={() => router.push('/garbage')}
                  accessibilityHint="Opens the Garbage Helper to set a sample location">
                  Set location
                </AppButton>
              }
              style={styles.trashEmptyState}
            />
          ) : null}

          {selectedGarbageLocation && garbageRules.length === 0 ? (
            <>
              <InfoBanner
                variant="warning"
                icon={<DashboardSymbol icon={icons.trash} color={Colors.light.warning} />}
                title={formatDashboardGarbageLocation(selectedGarbageLocation)}
                description="No sample trash rules found yet for this location."
              />
              <AppButton
                variant="outline"
                onPress={() => router.push('/garbage')}
                accessibilityHint="Opens the Garbage Helper with sample sorting and collection rules">
                View trash guide
              </AppButton>
            </>
          ) : null}

          {selectedGarbageLocation && garbageRules.length > 0 && garbageReminder ? (
            <>
              <InfoBanner
                variant="warning"
                icon={<DashboardSymbol icon={icons.trash} color={Colors.light.warning} />}
                title={`${GARBAGE_CATEGORY_LABELS[garbageReminder.rule.category]} — ${garbageReminder.nextCollection.status}`}
                description={`${formatDashboardGarbageLocation(selectedGarbageLocation)} • ${garbageReminder.nextCollection.dayLabel}`}
              />
              <View style={styles.trashDetails}>
                <Text style={styles.cardDescription}>
                  Example items: {garbageReminder.rule.exampleItems.slice(0, 4).join(', ')}
                </Text>
                <Text style={styles.cardDescription}>
                  Location: {formatGarbageLocation(selectedGarbageLocation)}
                </Text>
              </View>
              <AppButton
                variant="outline"
                onPress={() => router.push('/garbage')}
                accessibilityHint="Opens the Garbage Helper with sample sorting and collection rules">
                View trash guide
              </AppButton>
            </>
          ) : null}
        </AppCard>
      </View>

      <View style={styles.summaryGrid}>
        <AppCard style={styles.summaryCard}>
          <View style={styles.cardHeading}>
            <View style={[styles.iconTile, styles.expenseIcon]}>
              <DashboardSymbol icon={icons.expense} color={Colors.light.success} />
            </View>
            <Text style={styles.cardEyebrow}>Expense summary</Text>
          </View>

          {expensesError ? (
            <Text style={styles.cardDescription}>Expense data could not be loaded right now.</Text>
          ) : null}

          {!isLoadingExpenses && !hasExpenses ? (
            <EmptyState
              title="No expenses yet. Start tracking your daily spending in Japan."
              action={
                <AppButton
                  fullWidth
                  variant="outline"
                  onPress={() => router.push('/expenses')}
                  accessibilityHint="Opens the Japan Expense Tracker to add an expense">
                  Add expense
                </AppButton>
              }
              style={styles.expenseEmptyState}
            />
          ) : (
            <>
              <View style={styles.expenseStatsGrid}>
                <View style={styles.expenseStat}>
                  <Text style={styles.expenseStatLabel}>This week</Text>
                  <Text style={styles.expenseStatValue}>{formatYen(weeklyExpenseTotal)}</Text>
                </View>
                <View style={styles.expenseStat}>
                  <Text style={styles.expenseStatLabel}>This month</Text>
                  <Text style={styles.expenseStatValue}>{formatYen(monthlyExpenseTotal)}</Text>
                </View>
              </View>
              <View style={styles.expenseDetails}>
                <Text style={styles.cardDescription}>
                  Top category: {topExpenseCategory?.label ?? 'No category yet'}
                </Text>
                <Text style={styles.cardDescription}>
                  {isLoadingExpenses ? 'Loading expenses…' : expenseCountLabel}
                </Text>
              </View>
              <AppButton
                variant="outline"
                onPress={() => router.push('/expenses')}
                accessibilityHint="Opens the Japan Expense Tracker">
                View expenses
              </AppButton>
            </>
          )}
        </AppCard>

        <AppCard style={[styles.summaryCard, styles.emergencyCard]}>
          <View style={styles.cardHeading}>
            <View style={[styles.iconTile, styles.emergencyIcon]}>
              <DashboardSymbol icon={icons.emergency} color={Colors.light.danger} />
            </View>
            <Text style={styles.cardEyebrow}>Quick access</Text>
          </View>
          <Text style={styles.cardTitle}>{data.emergency.title}</Text>
          <Text style={styles.cardDescription}>{data.emergency.description}</Text>
          <AppButton
            variant="danger"
            onPress={() => router.push('/emergency')}
            accessibilityHint="Opens the Emergency Guide with Japan emergency numbers and checklist">
            Open Emergency Guide
          </AppButton>
        </AppCard>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Japan life" description="A quick look at your local progress." />

        <AppCard style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <View style={[styles.iconTile, styles.checklistIcon]}>
              <DashboardSymbol icon={icons.checklist} color={Colors.light.primary} />
            </View>
            <View style={styles.progressCopy}>
              <Text style={styles.cardTitle}>Move-in checklist</Text>
              <Text style={styles.cardDescription}>
                {moveInCompletedCount} of {MOCK_MOVE_IN_TASKS.length} tasks complete
              </Text>
            </View>
            <Text style={styles.progressPercent}>{Math.round(progress * 100)}%</Text>
          </View>
          <View
            accessibilityLabel={`${Math.round(progress * 100)} percent of move-in tasks complete`}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
            style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          <AppButton
            variant="outline"
            fullWidth
            onPress={() => router.push('/move-in')}
            accessibilityHint="Opens the Apartment Move-in Checklist">
            Open checklist
          </AppButton>
        </AppCard>

        {data.savedAddress ? (
          <AppCard style={styles.addressCard}>
            <View style={styles.addressHeader}>
              <View style={[styles.iconTile, styles.addressIcon]}>
                <DashboardSymbol icon={icons.address} color={Colors.light.primary} />
              </View>
              <View style={styles.addressCopy}>
                <Text style={styles.cardEyebrow}>Saved address</Text>
                <Text style={styles.cardTitle}>{data.savedAddress.label}</Text>
              </View>
            </View>
            <Text selectable style={styles.addressText}>
              {data.savedAddress.formattedAddress}
            </Text>
            <AppButton
              variant="outline"
              disabled
              fullWidth
              accessibilityHint="Address Formatter is coming soon">
              Coming soon
            </AppButton>
          </AppCard>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Quick helpers"
          description="Fast access when you need language or label help."
        />
        <View style={styles.toolGrid}>
          {data.commonTools.map((tool) => {
            const route = DASHBOARD_TOOL_ROUTES[tool.id];
            const isReadyTool = Boolean(route);

            return (
              <ModuleCard
                key={tool.id}
                title={tool.title}
                description={tool.description}
                icon={<DashboardSymbol icon={tool.icon} />}
                badge={
                  <Text style={styles.badgeText}>
                    {isReadyTool ? 'Ready' : 'Coming soon'}
                  </Text>
                }
                disabled={!isReadyTool}
                onPress={isReadyTool ? () => router.push(route) : undefined}
                accessibilityHint={
                  isReadyTool ? `Opens ${tool.title}` : `${tool.title} is coming soon`
                }
                style={styles.toolCard}
              />
            );
          })}
        </View>
      </View>

      <InfoBanner
        title="Local-first MVP"
        description="These dashboard details are sample local data for now. Nothing is sent to a server."
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    paddingTop: Platform.select({ web: 96, default: Spacing.lg }),
    paddingBottom: Spacing.xxl + 80,
    gap: Spacing.xl,
  },
  greeting: {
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
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  summaryCard: {
    flexGrow: 1,
    flexBasis: 260,
    gap: Spacing.md,
  },
  trashReminderCard: {
    gap: Spacing.md,
  },
  trashDetails: {
    gap: Spacing.xs,
  },
  trashEmptyState: {
    padding: Spacing.lg,
  },
  emergencyCard: {
    borderColor: Colors.light.softRed,
  },
  cardHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconTile: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
  },
  expenseIcon: {
    backgroundColor: Colors.light.softGreen,
  },
  emergencyIcon: {
    backgroundColor: Colors.light.softRed,
  },
  checklistIcon: {
    backgroundColor: Colors.light.softRed,
  },
  addressIcon: {
    backgroundColor: Colors.light.softYellow,
  },
  cardEyebrow: {
    flex: 1,
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '600',
  },
  cardTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '600',
  },
  metric: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xxl,
    lineHeight: 38,
    fontWeight: '700',
  },
  cardDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  expenseStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  expenseStat: {
    flexGrow: 1,
    flexBasis: 108,
    padding: Spacing.md,
    gap: Spacing.xs,
    backgroundColor: Colors.light.background,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.md,
  },
  expenseStatLabel: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '600',
  },
  expenseStatValue: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  expenseDetails: {
    gap: Spacing.xs,
  },
  expenseEmptyState: {
    padding: Spacing.lg,
  },
  progressCard: {
    gap: Spacing.lg,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  progressCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  progressPercent: {
    color: Colors.light.primary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  progressTrack: {
    height: 10,
    overflow: 'hidden',
    backgroundColor: Colors.light.border,
    borderRadius: Radius.pill,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.light.primary,
    borderRadius: Radius.pill,
  },
  addressCard: {
    gap: Spacing.lg,
  },
  addressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  addressCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  addressText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 24,
  },
  toolGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  toolCard: {
    flexGrow: 1,
    flexBasis: 155,
    maxWidth: 376,
  },
  badgeText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '600',
  },
  symbolFallback: {
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
});