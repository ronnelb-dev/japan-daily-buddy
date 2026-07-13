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
  getGarbageRulesForLocation,
  normalizeGarbageLocation,
} from '@/modules/garbage/garbage.utils';
import type { DashboardIcon } from '@/modules/dashboard/dashboard.types';
import {
  createDefaultReminderSettings,
  normalizeReminderSettings,
  type ReminderSettings,
} from '@/types/reminders';
import type { UserProfile } from '@/types/user';
import { normalizeStringArray } from '@/utils/storageNormalizers';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Ohayou';
  if (hour < 18) return 'Konnichiwa';
  return 'Konbanwa';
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

const DEFAULT_REMINDER_SETTINGS = createDefaultReminderSettings();

function DashboardStat({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: string;
}) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, accent ? { color: accent } : null]}>{value}</Text>
      {hint ? <Text style={styles.statHint}>{hint}</Text> : null}
    </View>
  );
}

function DashboardShortcut({
  title,
  description,
  icon,
  onPress,
  badge,
  disabled,
}: {
  title: string;
  description: string;
  icon: DashboardIcon;
  onPress?: () => void;
  badge: string;
  disabled?: boolean;
}) {
  return (
    <AppCard style={styles.shortcutCard}>
      <View style={styles.shortcutTopRow}>
        <View style={styles.shortcutIcon}>
          <DashboardSymbol icon={icon} />
        </View>
        <View style={styles.shortcutBadge}>
          <Text style={styles.shortcutBadgeText}>{badge}</Text>
        </View>
      </View>
      <View style={styles.shortcutCopy}>
        <Text style={styles.shortcutTitle}>{title}</Text>
        <Text style={styles.shortcutDescription}>{description}</Text>
      </View>
      <AppButton
        variant="outline"
        fullWidth
        disabled={disabled}
        onPress={onPress}
        accessibilityHint={disabled ? `${title} is coming soon` : `Open ${title}`}>
        {disabled ? 'Coming soon' : 'Open'}
      </AppButton>
    </AppCard>
  );
}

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
  const {
    value: storedReminderSettings,
    error: reminderSettingsError,
    reload: reloadReminderSettings,
  } = useStoredState<ReminderSettings>(
    STORAGE_KEYS.REMINDER_SETTINGS,
    DEFAULT_REMINDER_SETTINGS,
  );

  const safeCompletedMoveInIds = normalizeStringArray(completedMoveInIds);
  const moveInCompletedCount = MOCK_MOVE_IN_TASKS.filter((task) =>
    safeCompletedMoveInIds.includes(task.id),
  ).length;
  const moveInProgress = MOCK_MOVE_IN_TASKS.length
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
    getGarbageRulesForLocation(selectedGarbageLocation),
    selectedGarbageLocation,
  );
  const reminderSettings = normalizeReminderSettings(storedReminderSettings);
  const areRemindersEnabled =
    reminderSettings.trashRemindersEnabled ||
    reminderSettings.moveInRemindersEnabled ||
    reminderSettings.emergencyBagReminderEnabled ||
    reminderSettings.weeklyExpenseReviewEnabled;

  useFocusEffect(
    useCallback(() => {
      void reloadProfile();
      void reloadMoveInProgress();
      void reloadExpenses();
      void reloadGarbageLocation();
      void reloadReminderSettings();
    }, [
      reloadExpenses,
      reloadGarbageLocation,
      reloadMoveInProgress,
      reloadProfile,
      reloadReminderSettings,
    ]),
  );

  const userName = storedProfile?.displayName || data.profile.displayName;
  const reminderStatusLabel = reminderSettingsError
    ? 'Reminder settings need a refresh'
    : areRemindersEnabled
      ? 'Local reminders are on'
      : 'Local reminders are off';
  const reminderStatusDescription = reminderSettingsError
    ? 'We could not load your reminder settings right now.'
    : areRemindersEnabled
      ? 'Gentle nudges stay on this device and help you keep the day calm.'
      : 'Turn them on when you want simple nudges for trash, expenses, or move-in tasks.';

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent}>
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={styles.heroTextBlock}>
            <Text accessibilityRole="header" style={styles.heroGreeting}>
              {getGreeting()}, {userName}
            </Text>
            <Text style={styles.heroSubtitle}>Your quick guide for daily life in Japan.</Text>
          </View>
          <View style={styles.heroDatePill}>
            <DashboardSymbol icon={icons.calendar} color={Colors.light.primary} size={18} />
            <Text style={styles.heroDateLabel}>{formatToday()}</Text>
          </View>
        </View>

        <View style={styles.heroTodayCard}>
          <Text style={styles.heroEyebrow}>Today in Japan</Text>
          <Text style={styles.heroTitle}>{data.today.title}</Text>
          <Text style={styles.heroDescription}>{data.today.summary}</Text>
        </View>
      </View>

      <AppCard style={styles.primarySignalCard}>
        <View style={styles.cardHeading}>
          <View style={[styles.iconTile, styles.trashIcon]}>
            <DashboardSymbol icon={icons.trash} color={Colors.light.warning} />
          </View>
          <View style={styles.cardHeadingCopy}>
            <Text style={styles.cardEyebrow}>Most urgent</Text>
            <Text style={styles.cardTitle}>Trash reminder</Text>
          </View>
        </View>

        {garbageLocationError ? (
          <Text style={styles.cardDescription}>
            Trash reminder settings could not be loaded right now.
          </Text>
        ) : null}

        {!selectedGarbageLocation ? (
          <EmptyState
            title="Set your ward to see sample trash reminders."
            description="A city or ward makes the next collection day easier to scan."
            action={
              <AppButton
                fullWidth
                variant="outline"
                onPress={() => router.push('/garbage')}
                accessibilityHint="Opens the Garbage Helper to set a sample location">
                Set location
              </AppButton>
            }
            style={styles.inlineEmptyState}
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
            <View style={styles.reminderPanel}>
              <Text style={styles.reminderCategory}>
                {GARBAGE_CATEGORY_LABELS[garbageReminder.rule.category]}
              </Text>
              <Text style={styles.reminderTiming}>{garbageReminder.nextCollection.status}</Text>
              <Text style={styles.reminderMeta}>
                {formatDashboardGarbageLocation(selectedGarbageLocation)} •{' '}
                {garbageReminder.nextCollection.dayLabel}
              </Text>
              <Text style={styles.reminderNote}>
                Example items: {garbageReminder.rule.exampleItems.slice(0, 4).join(', ')}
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

      <View style={styles.actionGrid}>
        <DashboardShortcut
          title="Emergency help"
          description="Keep Japan emergency numbers easy to reach."
          icon={icons.emergency}
          badge="Always ready"
          onPress={() => router.push('/emergency')}
        />
        <DashboardShortcut
          title="Add expense"
          description="Record today’s spending before it slips away."
          icon={icons.expense}
          badge="Quick entry"
          onPress={() => router.push('/expenses')}
        />
        <DashboardShortcut
          title="Move-in checklist"
          description="Track setup tasks for your home in Japan."
          icon={icons.checklist}
          badge="Progress"
          onPress={() => router.push('/move-in')}
        />
        <DashboardShortcut
          title="Saved address"
          description="Open your formatted address for forms and deliveries."
          icon={icons.address}
          badge={data.savedAddress ? 'Saved' : 'Not set'}
          disabled={!data.savedAddress}
          onPress={data.savedAddress ? undefined : undefined}
        />
      </View>

      <View style={styles.section}>
        <SectionHeader title="Status at a glance" description="Short updates you can scan in a few seconds." />
        <View style={styles.statsGrid}>
          <DashboardStat
            label="This week"
            value={formatYen(weeklyExpenseTotal)}
            hint={expensesError ? 'Expense data needs a refresh' : 'Spending so far'}
            accent={Colors.light.success}
          />
          <DashboardStat
            label="This month"
            value={formatYen(monthlyExpenseTotal)}
            hint={topExpenseCategory?.label ?? 'No category yet'}
          />
          <DashboardStat
            label="Move-in"
            value={`${Math.round(moveInProgress * 100)}%`}
            hint={`${moveInCompletedCount} of ${MOCK_MOVE_IN_TASKS.length} tasks complete`}
            accent={Colors.light.primary}
          />
        </View>
      </View>

      <AppCard style={styles.reminderStatusCard}>
        <View style={styles.cardHeading}>
          <View style={[styles.iconTile, styles.reminderIcon]}>
            <DashboardSymbol icon={icons.calendar} color={Colors.light.primary} />
          </View>
          <View style={styles.cardHeadingCopy}>
            <Text style={styles.cardEyebrow}>Reminder status</Text>
            <Text style={styles.cardTitle}>{reminderStatusLabel}</Text>
          </View>
        </View>
        <Text style={styles.cardDescription}>{reminderStatusDescription}</Text>
        <AppButton
          variant="outline"
          fullWidth
          onPress={() => router.push('/settings')}
          accessibilityHint="Opens Settings to manage local reminders">
          Manage reminders
        </AppButton>
      </AppCard>

      <View style={styles.section}>
        <SectionHeader
          title="Daily details"
          description="Practical context that helps keep the day low-stress."
        />

        <View style={styles.detailsStack}>
          <AppCard style={styles.detailCard}>
            <View style={styles.cardHeading}>
              <View style={[styles.iconTile, styles.expenseIcon]}>
                <DashboardSymbol icon={icons.expense} color={Colors.light.success} />
              </View>
              <View style={styles.cardHeadingCopy}>
                <Text style={styles.cardEyebrow}>Expense summary</Text>
                <Text style={styles.cardTitle}>Track spending in yen</Text>
              </View>
            </View>

            {expensesError ? (
              <Text style={styles.cardDescription}>Expense data could not be loaded right now.</Text>
            ) : null}

            {!isLoadingExpenses && !hasExpenses ? (
              <EmptyState
                title="No expenses yet."
                description="Start with one small purchase so the pattern is easy to keep."
                action={
                  <AppButton
                    fullWidth
                    variant="outline"
                    onPress={() => router.push('/expenses')}
                    accessibilityHint="Opens the Japan Expense Tracker to add an expense">
                    Add expense
                  </AppButton>
                }
                style={styles.inlineEmptyState}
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
                <View style={styles.detailCopyStack}>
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

          <AppCard style={styles.detailCard}>
            <View style={styles.cardHeading}>
              <View style={[styles.iconTile, styles.checklistIcon]}>
                <DashboardSymbol icon={icons.checklist} color={Colors.light.primary} />
              </View>
              <View style={styles.cardHeadingCopy}>
                <Text style={styles.cardEyebrow}>Move-in checklist</Text>
                <Text style={styles.cardTitle}>Stay on top of setup tasks</Text>
              </View>
            </View>
            <Text style={styles.cardDescription}>
              {moveInCompletedCount} of {MOCK_MOVE_IN_TASKS.length} tasks complete
            </Text>
            <View
              accessibilityLabel={`${Math.round(moveInProgress * 100)} percent of move-in tasks complete`}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: Math.round(moveInProgress * 100) }}
              style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${moveInProgress * 100}%` }]} />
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
            <AppCard style={styles.detailCard}>
              <View style={styles.cardHeading}>
                <View style={[styles.iconTile, styles.addressIcon]}>
                  <DashboardSymbol icon={icons.address} color={Colors.light.primary} />
                </View>
                <View style={styles.cardHeadingCopy}>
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
                badge={<Text style={styles.badgeText}>{isReadyTool ? 'Ready' : 'Coming soon'}</Text>}
                disabled={!isReadyTool}
                onPress={isReadyTool ? () => router.push(route) : undefined}
                accessibilityHint={isReadyTool ? `Opens ${tool.title}` : `${tool.title} is coming soon`}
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
    paddingBottom: Spacing.xxl + 88,
    gap: Spacing.lg,
  },
  heroCard: {
    gap: Spacing.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  heroTextBlock: {
    flex: 1,
    gap: Spacing.xs,
  },
  heroGreeting: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xl,
    lineHeight: 31,
    fontWeight: '700',
  },
  heroSubtitle: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  heroDatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Colors.light.softBlue,
  },
  heroDateLabel: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
  },
  heroTodayCard: {
    gap: Spacing.sm,
    padding: Spacing.lg,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.xl,
  },
  heroEyebrow: {
    color: Colors.light.primary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  heroTitle: {
    color: Colors.light.textPrimary,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '700',
  },
  heroDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  primarySignalCard: {
    gap: Spacing.md,
  },
  section: {
    gap: Spacing.md,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  shortcutCard: {
    flexGrow: 1,
    flexBasis: 155,
    gap: Spacing.md,
    justifyContent: 'space-between',
  },
  shortcutTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  shortcutIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.softRed,
    borderRadius: Radius.md,
  },
  shortcutBadge: {
    minHeight: 28,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.softYellow,
    borderRadius: Radius.pill,
  },
  shortcutBadgeText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
  },
  shortcutCopy: {
    gap: Spacing.xs,
  },
  shortcutTitle: {
    color: Colors.light.textPrimary,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
  },
  shortcutDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  statCard: {
    flexGrow: 1,
    flexBasis: 96,
    gap: Spacing.xs,
    padding: Spacing.lg,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.xl,
  },
  statLabel: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  statValue: {
    color: Colors.light.textPrimary,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
  },
  statHint: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  reminderStatusCard: {
    gap: Spacing.md,
  },
  detailsStack: {
    gap: Spacing.md,
  },
  detailCard: {
    gap: Spacing.md,
  },
  inlineEmptyState: {
    marginTop: Spacing.xs,
  },
  cardHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  cardHeadingCopy: {
    flex: 1,
    gap: 2,
  },
  iconTile: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
  },
  trashIcon: {
    backgroundColor: Colors.light.softYellow,
  },
  expenseIcon: {
    backgroundColor: Colors.light.softGreen,
  },
  emergencyIcon: {
    backgroundColor: Colors.light.softRed,
  },
  checklistIcon: {
    backgroundColor: Colors.light.softBlue,
  },
  reminderIcon: {
    backgroundColor: Colors.light.softBlue,
  },
  addressIcon: {
    backgroundColor: Colors.light.softBlue,
  },
  cardEyebrow: {
    color: Colors.light.primary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  cardTitle: {
    color: Colors.light.textPrimary,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '700',
  },
  cardDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  reminderPanel: {
    gap: Spacing.xs,
    padding: Spacing.lg,
    backgroundColor: Colors.light.softYellow,
    borderRadius: Radius.lg,
  },
  reminderCategory: {
    color: Colors.light.textPrimary,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
  },
  reminderTiming: {
    color: Colors.light.warning,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  reminderMeta: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  reminderNote: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  expenseStatsGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  expenseStat: {
    flex: 1,
    gap: Spacing.xs,
    padding: Spacing.md,
    backgroundColor: Colors.light.softGreen,
    borderRadius: Radius.lg,
  },
  expenseStatLabel: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  expenseStatValue: {
    color: Colors.light.textPrimary,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  },
  detailCopyStack: {
    gap: Spacing.xs,
  },
  progressTrack: {
    height: 10,
    backgroundColor: Colors.light.softBlue,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.light.primary,
    borderRadius: Radius.pill,
  },
  addressText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  toolGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  toolCard: {
    flexGrow: 1,
    flexBasis: 158,
    minHeight: 0,
  },
  badgeText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
  },
  symbolFallback: {
    fontSize: FontSize.sm,
    lineHeight: 18,
    fontWeight: '800',
  },
});
