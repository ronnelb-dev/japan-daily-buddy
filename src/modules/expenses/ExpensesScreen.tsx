import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useExpenseSync } from '@/hooks/useExpenseSync';
import { useExpenses } from '@/hooks/useExpenses';
import { useUserProfile } from '@/hooks/useUserProfile';
import type { Expense, ExpenseCategory } from '@/modules/expenses/expenses.types';
import {
  EXPENSE_CATEGORIES,
  formatYen,
  getExpenseCategoryLabel,
  getLocalDateString,
  getMonthlyExpenseTotal,
  getWeeklyExpenseTotal,
  isValidLocalDateString,
  sortRecentExpenses,
} from '@/modules/expenses/expenses.utils';

type ExpenseForm = {
  title: string;
  amountYen: string;
  category: ExpenseCategory;
  date: string;
  note: string;
};

type FormErrors = Partial<Record<keyof ExpenseForm, string>>;

const DEFAULT_FORM: ExpenseForm = {
  title: '',
  amountYen: '',
  category: 'food',
  date: getLocalDateString(),
  note: '',
};

function createExpenseId() {
  return `expense-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseAmountYen(value: string) {
  const trimmed = value.trim();

  if (!/^\d+$/.test(trimmed)) return null;

  const parsed = Number(trimmed);

  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function validateForm(form: ExpenseForm) {
  const errors: FormErrors = {};
  const title = form.title.trim();
  const amountYen = parseAmountYen(form.amountYen);
  const date = form.date.trim();

  if (!title) {
    errors.title = 'Add a short title for this expense.';
  }

  if (amountYen === null) {
    errors.amountYen = 'Enter a positive whole-yen amount.';
  }

  if (!date || !isValidLocalDateString(date)) {
    errors.date = 'Use a valid date like 2026-06-26.';
  }

  return {
    errors,
    isValid: Object.keys(errors).length === 0,
    normalized: {
      title,
      amountYen: amountYen ?? 0,
      date,
      note: form.note.trim(),
    },
  };
}

function parseLocalDateString(dateString: string) {
  const [year, month, day] = dateString.split('-').map(Number);

  if (!year || !month || !day) return null;

  return new Date(year, month - 1, day);
}

function formatDisplayDate(dateString: string) {
  const date = parseLocalDateString(dateString);

  if (!date) return dateString;

  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function formatMonthLabel(date: Date) {
  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function toISODateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, offset: number) {
  return new Date(date.getFullYear(), date.getMonth() + offset, 1);
}

function buildCalendarDays(monthDate: Date) {
  const firstOfMonth = startOfMonth(monthDate);
  const startWeekday = firstOfMonth.getDay();
  const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
  const cells: Array<{ key: string; date?: Date }> = [];

  for (let index = 0; index < startWeekday; index += 1) {
    cells.push({ key: `blank-${index}` });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      key: `${monthDate.getFullYear()}-${monthDate.getMonth()}-${day}`,
      date: new Date(monthDate.getFullYear(), monthDate.getMonth(), day),
    });
  }

  return cells;
}

function DatePickerField({
  label,
  value,
  helperText,
  onPress,
  error,
}: {
  label: string;
  value: string;
  helperText?: string;
  onPress: () => void;
  error?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={helperText ?? 'Opens a date picker'}
      onPress={onPress}
      style={({ pressed }) => [styles.dateField, pressed && styles.dateFieldPressed, error && styles.dateFieldError]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.dateFieldValue}>{value}</Text>
      {helperText ? <Text style={styles.dateFieldHelper}>{helperText}</Text> : null}
      {error ? <Text style={styles.dateFieldErrorText}>{error}</Text> : null}
    </Pressable>
  );
}

function DatePickerModal({
  visible,
  value,
  onChange,
  onClose,
}: {
  visible: boolean;
  value: string;
  onChange: (nextValue: string) => void;
  onClose: () => void;
}) {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const parsed = parseLocalDateString(value) ?? new Date();

    return startOfMonth(parsed);
  });
  const [draftValue, setDraftValue] = useState(value);

  useEffect(() => {
    if (!visible) return;

    const parsed = parseLocalDateString(value) ?? new Date();
    setDraftValue(value);
    setVisibleMonth(startOfMonth(parsed));
  }, [value, visible]);

  if (!visible) return null;

  const calendarDays = buildCalendarDays(visibleMonth);
  const selectedDate = parseLocalDateString(draftValue);
  const today = new Date();

  const handleSelect = (nextDate: Date) => {
    setDraftValue(toISODateString(nextDate));
  };

  const handleConfirm = () => {
    onChange(draftValue);
    onClose();
  };

  return (
    <Modal animationType="fade" transparent visible onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <Pressable style={styles.modalBackdropPressable} onPress={onClose} />
        <View style={styles.datePickerSheet}>
          <View style={styles.datePickerHeader}>
            <Text style={styles.datePickerTitle}>Choose date</Text>
            <Text style={styles.datePickerSubtitle}>
              Select the date of the expense. This keeps the list and totals accurate.
            </Text>
          </View>

          <View style={styles.monthNav}>
            <AppButton
              variant="outline"
              onPress={() => setVisibleMonth((current) => addMonths(current, -1))}
              style={styles.monthButton}>
              Previous
            </AppButton>
            <Text style={styles.monthLabel}>{formatMonthLabel(visibleMonth)}</Text>
            <AppButton
              variant="outline"
              onPress={() => setVisibleMonth((current) => addMonths(current, 1))}
              style={styles.monthButton}>
              Next
            </AppButton>
          </View>

          <View style={styles.weekdayRow}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label) => (
              <Text key={label} style={styles.weekdayLabel}>
                {label}
              </Text>
            ))}
          </View>

          <View style={styles.calendarGrid}>
            {calendarDays.map((cell) => {
              if (!cell.date) {
                return <View key={cell.key} style={styles.calendarBlank} />;
              }

              const cellDate = cell.date;
              const isSelected = selectedDate
                ? toISODateString(cellDate) === toISODateString(selectedDate)
                : false;
              const isToday =
                toISODateString(cellDate) === toISODateString(today);

              return (
                <Pressable
                  key={cell.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => handleSelect(cellDate)}
                  style={({ pressed }) => [
                    styles.calendarDay,
                    isSelected && styles.calendarDaySelected,
                    isToday && !isSelected && styles.calendarDayToday,
                    pressed && styles.calendarDayPressed,
                  ]}>
                  <Text style={[styles.calendarDayText, isSelected && styles.calendarDayTextSelected]}>
                    {cellDate.getDate()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.datePickerFooter}>
            <AppButton
              variant="outline"
              fullWidth
              onPress={() => {
                handleSelect(new Date());
                setVisibleMonth(startOfMonth(new Date()));
              }}>
              Today
            </AppButton>
            <AppButton variant="outline" fullWidth onPress={onClose}>
              Cancel
            </AppButton>
            <AppButton fullWidth onPress={handleConfirm}>
              Use date
            </AppButton>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function ExpenseStatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statHint}>{hint}</Text>
    </View>
  );
}

function SectionShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <SectionHeader title={title} description={description} />
      {children}
    </View>
  );
}

function CategoryBreakdownRow({
  label,
  amount,
  share,
}: {
  label: string;
  amount: number;
  share: number;
}) {
  return (
    <View style={styles.breakdownRow}>
      <View style={styles.breakdownTopRow}>
        <Text style={styles.breakdownLabel}>{label}</Text>
        <Text style={styles.breakdownAmount}>{formatYen(amount)}</Text>
      </View>
      <View style={styles.breakdownTrack}>
        <View style={[styles.breakdownFill, { width: `${Math.max(share, 6)}%` }]} />
      </View>
    </View>
  );
}

function RecentExpenseRow({
  expense,
  onDelete,
}: {
  expense: Expense;
  onDelete: () => void;
}) {
  return (
    <AppCard style={styles.recentExpenseCard}>
      <View style={styles.expenseHeader}>
        <View style={styles.expenseTitleBlock}>
          <Text style={styles.expenseTitle}>{expense.title}</Text>
          <Text style={styles.expenseMeta}>
            {getExpenseCategoryLabel(expense.category)} • {expense.date}
          </Text>
        </View>
        <Text style={styles.expenseAmount}>{formatYen(expense.amountYen)}</Text>
      </View>

      {expense.note ? <Text style={styles.expenseNote}>{expense.note}</Text> : null}

      <AppButton variant="outline" accessibilityHint={`Starts delete confirmation for ${expense.title}`} onPress={onDelete}>
        Delete expense
      </AppButton>
    </AppCard>
  );
}

export function ExpensesScreen() {
  const router = useRouter();
  const { expenses, isLoading, isSaving, error, addExpense, deleteExpense } = useExpenses();
  const { value: userProfile } = useUserProfile();
  const {
    status: cloudStatus,
    syncSettings: cloudSyncSettings,
    isRefreshing: isLoadingCloudSync,
    isSyncing,
    error: cloudSyncError,
    syncNow,
  } = useExpenseSync();
  const [form, setForm] = useState<ExpenseForm>(DEFAULT_FORM);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [status, setStatus] = useState<'idle' | 'saved' | 'deleted'>('idle');
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const weeklyTotal = useMemo(() => getWeeklyExpenseTotal(expenses), [expenses]);
  const monthlyTotal = useMemo(() => getMonthlyExpenseTotal(expenses), [expenses]);
  const recentExpenses = useMemo(() => sortRecentExpenses(expenses), [expenses]);
  const beginnerMode = userProfile?.beginnerMode ?? true;

  const categoryBreakdown = useMemo(() => {
    const totals = EXPENSE_CATEGORIES.map((category) => {
      const total = expenses
        .filter((expense) => expense.category === category.id)
        .reduce((sum, expense) => sum + expense.amountYen, 0);

      return {
        id: category.id,
        label: category.label,
        total,
      };
    }).filter((item) => item.total > 0);

    const totalAmount = totals.reduce((sum, item) => sum + item.total, 0);

    return totals
      .sort((first, second) => second.total - first.total)
      .map((item) => ({
        ...item,
        share: totalAmount > 0 ? Math.round((item.total / totalAmount) * 100) : 0,
      }));
  }, [expenses]);

  const topCategory = categoryBreakdown[0] ?? null;

  const updateField = <Key extends keyof ExpenseForm>(key: Key, value: ExpenseForm[Key]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setStatus('idle');
    setFormErrors((current) => ({ ...current, [key]: undefined }));
  };

  const handleAddExpense = async () => {
    const result = validateForm(form);

    if (!result.isValid) {
      setFormErrors(result.errors);
      setStatus('idle');
      return;
    }

    const now = new Date().toISOString();
    const nextExpense: Expense = {
      id: createExpenseId(),
      title: result.normalized.title,
      amountYen: result.normalized.amountYen,
      category: form.category,
      date: result.normalized.date,
      note: result.normalized.note || undefined,
      createdAt: now,
      updatedAt: now,
    };
    const didSave = await addExpense(nextExpense);

    if (didSave) {
      setForm({ ...DEFAULT_FORM, date: getLocalDateString() });
      setFormErrors({});
      setStatus('saved');
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    const didDelete = await deleteExpense(expenseId);

    if (didDelete) {
      setConfirmingDeleteId(null);
      setStatus('deleted');
    }
  };

  const handleSyncNow = async () => {
    await syncNow();
  };

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <DatePickerModal
        visible={isDatePickerOpen}
        value={form.date}
        onChange={(nextValue) => {
          updateField('date', nextValue);
        }}
        onClose={() => setIsDatePickerOpen(false)}
      />

      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Expense Tracker
        </Text>
        <Text style={styles.screenSubtitle}>
          {beginnerMode
            ? 'Track simple yen expenses on this device.'
            : 'Track simple yen expenses on this device. No charts, no bank connection.'}
        </Text>
      </View>

      <AppCard style={styles.heroCard}>
        <View style={styles.heroCopy}>
          <Text style={styles.cardEyebrow}>At a glance</Text>
          <Text style={styles.heroTitle}>
            {beginnerMode
              ? 'Keep spending in yen easy to scan.'
              : 'Keep track of spending in yen without losing the big picture.'}
          </Text>
          <Text style={styles.cardDescription}>
            {beginnerMode
              ? 'Weekly totals, monthly totals, and recent entries stay simple and clear.'
              : 'Weekly and monthly totals are shown first, followed by category patterns and your most recent entries.'}
          </Text>
        </View>
        <View style={styles.heroStatsRow}>
          <ExpenseStatCard
            label="This week"
            value={formatYen(weeklyTotal)}
            hint="Monday through Sunday"
          />
          <ExpenseStatCard
            label="This month"
            value={formatYen(monthlyTotal)}
            hint="Current calendar month"
          />
          {!beginnerMode ? (
            <ExpenseStatCard
              label="Entries"
              value={`${recentExpenses.length}`}
              hint={recentExpenses.length ? 'saved locally' : 'nothing saved yet'}
            />
          ) : null}
        </View>
      </AppCard>

      <InfoBanner
        title="Local-only expense log"
        description={
          beginnerMode
            ? 'Expenses stay on your device and help with simple weekly and monthly totals.'
            : 'Expenses stay on your device and are used only for simple weekly and monthly totals.'
        }
      />

      <AppCard style={styles.syncCard}>
        <View style={styles.syncCopy}>
          <Text style={styles.cardEyebrow}>Cloud Sync</Text>
          <Text style={styles.cardTitle}>
            {!cloudStatus?.isSignedIn
              ? 'Guest mode'
              : cloudSyncSettings.syncExpenses
              ? 'Cloud backup on'
              : 'Local only'}
          </Text>
          <Text style={styles.helperText}>
            {cloudStatus?.notice ??
              'Expenses are saved on this device. They will sync when cloud backup is available.'}
          </Text>
          {cloudSyncSettings.lastExpenseSyncedAt ? (
            <Text style={styles.helperText}>
              Last synced: {new Date(cloudSyncSettings.lastExpenseSyncedAt).toLocaleString()}
            </Text>
          ) : null}
        </View>
        {cloudSyncSettings.syncExpenses ? (
          isLoadingCloudSync || isSyncing ? (
            <ActivityIndicator color={Colors.light.primary} />
          ) : (
            <AppButton variant="outline" onPress={() => void handleSyncNow()}>
              Sync now
            </AppButton>
          )
        ) : null}
      </AppCard>

      {cloudSyncError ? (
        <InfoBanner variant="warning" title="Cloud sync" description={cloudSyncError} />
      ) : null}

      {status === 'saved' ? (
        <InfoBanner variant="success" title="Expense saved" description="Your totals and recent list are updated." />
      ) : null}

      {status === 'deleted' ? (
        <InfoBanner variant="success" title="Expense deleted" description="The item was removed from your local list." />
      ) : null}

      {error ? <InfoBanner variant="warning" title="Expense storage issue" description={error} /> : null}

      <SectionShell
        title="Spending pattern"
        description={
          beginnerMode
            ? 'These totals help you scan where money is going.'
            : 'These totals help you scan where money is going before you open the full list.'
        }>
        <AppCard style={styles.summaryCard}>
          <View style={styles.patternHeader}>
            <View style={styles.patternCopy}>
              <Text style={styles.patternLabel}>Top category</Text>
              <Text style={styles.patternTitle}>
                {topCategory ? topCategory.label : 'No category yet'}
              </Text>
              <Text style={styles.helperText}>
                {topCategory ? `${formatYen(topCategory.total)} spent in this category` : 'Add a few expenses to see a pattern.'}
              </Text>
            </View>
            {!beginnerMode ? (
              <View style={styles.patternMetric}>
                <Text style={styles.patternMetricValue}>
                  {expenses.length ? `${Math.round((weeklyTotal / Math.max(monthlyTotal, 1)) * 100)}%` : '0%'}
                </Text>
                <Text style={styles.patternMetricHint}>week vs month</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.breakdownList}>
            {categoryBreakdown.length > 0 ? (
              categoryBreakdown.map((category) => (
                <CategoryBreakdownRow
                  key={category.id}
                  label={category.label}
                  amount={category.total}
                  share={category.share}
                />
              ))
            ) : (
              <EmptyState
                title="No category totals yet"
                description="As you add expenses, this area will show where most of your yen goes."
              />
            )}
          </View>
        </AppCard>
      </SectionShell>

      <SectionShell
        title="Recent expenses"
        description={
          beginnerMode
            ? recentExpenses.length
              ? `${recentExpenses.length} saved`
              : 'Nothing saved yet'
            : recentExpenses.length
              ? `${recentExpenses.length} saved locally`
              : 'Nothing saved yet'
        }>
        {isLoading ? (
          <AppCard style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Loading expenses…</Text>
          </AppCard>
        ) : null}

        {!isLoading && recentExpenses.length === 0 ? (
          <EmptyState
            title="No expenses yet"
            description="Add your first expense to track spending in Japan. It stays on this device by default."
          />
        ) : null}

        {!isLoading && recentExpenses.length > 0 ? (
          <View style={styles.expenseList}>
            {recentExpenses.map((expense) => {
              const isConfirmingDelete = confirmingDeleteId === expense.id;

              return (
                <AppCard key={expense.id} style={styles.expenseCard}>
                  <View style={styles.expenseHeader}>
                    <View style={styles.expenseTitleBlock}>
                      <Text style={styles.expenseTitle}>{expense.title}</Text>
                      <Text style={styles.expenseMeta}>
                        {getExpenseCategoryLabel(expense.category)} • {expense.date}
                      </Text>
                    </View>
                    <Text style={styles.expenseAmount}>{formatYen(expense.amountYen)}</Text>
                  </View>

                  {expense.note ? <Text style={styles.expenseNote}>{expense.note}</Text> : null}

                  {isConfirmingDelete ? (
                    <View style={styles.deleteActions}>
                      <AppButton
                        variant="outline"
                        disabled={isSaving}
                        style={styles.deleteButton}
                        onPress={() => setConfirmingDeleteId(null)}>
                        Cancel
                      </AppButton>
                      <AppButton
                        variant="danger"
                        loading={isSaving}
                        style={styles.deleteButton}
                        onPress={() => void handleDeleteExpense(expense.id)}>
                        Delete
                      </AppButton>
                    </View>
                  ) : (
                    <AppButton
                      variant="outline"
                      accessibilityHint={`Starts delete confirmation for ${expense.title}`}
                      onPress={() => {
                        setStatus('idle');
                        setConfirmingDeleteId(expense.id);
                      }}>
                      Delete expense
                    </AppButton>
                  )}
                </AppCard>
              );
            })}
          </View>
        ) : null}
      </SectionShell>

      <SectionShell
        title="Add expense"
        description="Keep it lightweight — title, yen amount, category, and date.">
        <AppCard style={styles.formCard}>
          <AppTextInput
            label="Title"
            value={form.title}
            placeholder="Example: Lunch"
            autoCapitalize="sentences"
            returnKeyType="next"
            error={formErrors.title}
            onChangeText={(value) => updateField('title', value)}
          />

          <View style={styles.formRow}>
            <AppTextInput
              label="Amount (¥)"
              value={form.amountYen}
              placeholder="1200"
              keyboardType="number-pad"
              returnKeyType="next"
              error={formErrors.amountYen}
              containerStyle={styles.formRowField}
              onChangeText={(value) => updateField('amountYen', value)}
            />
            <View style={styles.formRowField}>
              <DatePickerField
                label="Date"
                value={formatDisplayDate(form.date)}
                helperText="Tap to choose a date"
                error={formErrors.date}
                onPress={() => setIsDatePickerOpen(true)}
              />
            </View>
          </View>

          <View style={styles.categoryBlock}>
            <Text style={styles.fieldLabel}>Category</Text>
            <View accessibilityRole="radiogroup" style={styles.categoryGrid}>
              {EXPENSE_CATEGORIES.map((category) => {
                const isSelected = form.category === category.id;

                return (
                  <Pressable
                    key={category.id}
                    accessibilityRole="radio"
                    accessibilityLabel={category.label}
                    accessibilityState={{ checked: isSelected }}
                    onPress={() => updateField('category', category.id)}
                    style={({ pressed }) => [
                      styles.categoryChoice,
                      isSelected && styles.categoryChoiceSelected,
                      pressed && styles.categoryChoicePressed,
                    ]}>
                    <Text style={[styles.categoryText, isSelected && styles.categoryTextSelected]}>
                      {category.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <AppTextInput
            label="Note"
            value={form.note}
            placeholder="Optional"
            multiline
            textAlignVertical="top"
            style={styles.noteInput}
            onChangeText={(value) => updateField('note', value)}
          />

          <AppButton fullWidth loading={isSaving} onPress={() => void handleAddExpense()}>
            Save expense
          </AppButton>
        </AppCard>
      </SectionShell>

      <AppButton
        accessibilityHint="Returns to the Japan Life Dashboard"
        fullWidth
        variant="outline"
        onPress={() => router.push('/')}>
        Back to Dashboard
      </AppButton>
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
  heroCard: {
    gap: Spacing.lg,
  },
  heroCopy: {
    gap: Spacing.xs,
  },
  cardEyebrow: {
    color: Colors.light.primary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  heroTitle: {
    color: Colors.light.textPrimary,
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '700',
  },
  cardDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  heroStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  dateField: {
    minHeight: 88,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.md,
    gap: Spacing.xs,
  },
  dateFieldPressed: {
    backgroundColor: Colors.light.softYellow,
  },
  dateFieldError: {
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.softRed,
  },
  dateFieldValue: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '700',
  },
  dateFieldHelper: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
  },
  dateFieldErrorText: {
    color: Colors.light.primary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  modalBackdropPressable: {
    ...StyleSheet.absoluteFill,
  },
  datePickerSheet: {
    gap: Spacing.md,
    padding: Spacing.lg,
    paddingBottom: Spacing.xl + 12,
    backgroundColor: Colors.light.background,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
  },
  datePickerHeader: {
    gap: Spacing.xs,
  },
  datePickerTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  datePickerSubtitle: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  monthButton: {
    minWidth: 84,
    flexShrink: 0,
  },
  monthLabel: {
    flex: 1,
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekdayLabel: {
    width: '13.2857%',
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: Spacing.sm,
  },
  calendarBlank: {
    width: '13.2857%',
    minHeight: 42,
  },
  calendarDay: {
    width: '13.2857%',
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    backgroundColor: Colors.light.card,
  },
  calendarDaySelected: {
    backgroundColor: Colors.light.primary,
  },
  calendarDayToday: {
    borderWidth: 1,
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.softBlue,
  },
  calendarDayPressed: {
    backgroundColor: Colors.light.softYellow,
  },
  calendarDayText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '600',
  },
  calendarDayTextSelected: {
    color: Colors.light.background,
  },
  datePickerFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statCard: {
    flexGrow: 1,
    flexBasis: 96,
    gap: Spacing.xs,
    padding: Spacing.md,
    backgroundColor: Colors.light.softBlue,
    borderRadius: Radius.lg,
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
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  },
  statHint: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
  },
  section: {
    gap: Spacing.md,
  },
  summaryCard: {
    gap: Spacing.lg,
  },
  patternHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  patternCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  patternLabel: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
  },
  patternTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  patternMetric: {
    minWidth: 88,
    alignItems: 'flex-end',
    gap: Spacing.xs,
  },
  patternMetricValue: {
    color: Colors.light.textPrimary,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
  },
  patternMetricHint: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
  },
  breakdownList: {
    gap: Spacing.md,
  },
  breakdownRow: {
    gap: Spacing.xs,
  },
  breakdownTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  breakdownLabel: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '600',
  },
  breakdownAmount: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '600',
  },
  breakdownTrack: {
    height: 10,
    overflow: 'hidden',
    backgroundColor: Colors.light.border,
    borderRadius: Radius.pill,
  },
  breakdownFill: {
    height: '100%',
    backgroundColor: Colors.light.primary,
    borderRadius: Radius.pill,
  },
  formCard: {
    gap: Spacing.lg,
  },
  formRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  formRowField: {
    flexGrow: 1,
    flexBasis: 180,
  },
  categoryBlock: {
    gap: Spacing.sm,
  },
  fieldLabel: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '600',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  categoryChoice: {
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.pill,
  },
  categoryChoiceSelected: {
    backgroundColor: Colors.light.softRed,
    borderColor: Colors.light.primary,
  },
  categoryChoicePressed: {
    backgroundColor: Colors.light.softYellow,
  },
  categoryText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '600',
  },
  categoryTextSelected: {
    color: Colors.light.primary,
  },
  noteInput: {
    minHeight: 88,
  },
  loadingCard: {
    minHeight: 112,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  syncCard: {
    gap: Spacing.md,
  },
  syncCopy: {
    gap: Spacing.xs,
  },
  expenseList: {
    gap: Spacing.sm,
  },
  recentExpenseCard: {
    gap: Spacing.md,
  },
  expenseCard: {
    gap: Spacing.md,
  },
  expenseHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  expenseTitleBlock: {
    flex: 1,
    gap: Spacing.xs,
  },
  expenseTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '700',
  },
  expenseMeta: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  expenseAmount: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '800',
    textAlign: 'right',
  },
  expenseNote: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  deleteActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  deleteButton: {
    flexGrow: 1,
    flexBasis: 130,
  },
  helperText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
}) as Record<string, any>;
