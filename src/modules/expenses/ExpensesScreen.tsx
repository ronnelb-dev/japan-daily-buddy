import { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useExpenses } from '@/hooks/useExpenses';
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

export function ExpensesScreen() {
  const router = useRouter();
  const { expenses, isLoading, isSaving, error, addExpense, deleteExpense } = useExpenses();
  const [form, setForm] = useState<ExpenseForm>(DEFAULT_FORM);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [status, setStatus] = useState<'idle' | 'saved' | 'deleted'>('idle');
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const weeklyTotal = useMemo(() => getWeeklyExpenseTotal(expenses), [expenses]);
  const monthlyTotal = useMemo(() => getMonthlyExpenseTotal(expenses), [expenses]);
  const recentExpenses = useMemo(() => sortRecentExpenses(expenses), [expenses]);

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

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Expense Tracker
        </Text>
        <Text style={styles.screenSubtitle}>
          Track simple yen expenses on this device. No charts, no bank connection.
        </Text>
      </View>

      <InfoBanner
        title="Local-only expense log"
        description="For this MVP, expenses stay on your device and are used only for simple weekly and monthly totals."
      />

      {status === 'saved' ? (
        <InfoBanner variant="success" title="Expense saved" description="Your totals and recent list are updated." />
      ) : null}

      {status === 'deleted' ? (
        <InfoBanner variant="success" title="Expense deleted" description="The item was removed from your local list." />
      ) : null}

      {error ? <InfoBanner variant="warning" title="Expense storage issue" description={error} /> : null}

      <View style={styles.summaryGrid}>
        <AppCard style={styles.summaryCard}>
          <Text style={styles.cardEyebrow}>This week</Text>
          <Text style={styles.metric}>{formatYen(weeklyTotal)}</Text>
          <Text style={styles.helperText}>Monday through Sunday</Text>
        </AppCard>
        <AppCard style={styles.summaryCard}>
          <Text style={styles.cardEyebrow}>This month</Text>
          <Text style={styles.metric}>{formatYen(monthlyTotal)}</Text>
          <Text style={styles.helperText}>Current calendar month</Text>
        </AppCard>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Add expense" description="Keep it lightweight — title, yen amount, category, and date." />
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
            <AppTextInput
              label="Date"
              value={form.date}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
              returnKeyType="next"
              error={formErrors.date}
              containerStyle={styles.formRowField}
              onChangeText={(value) => updateField('date', value)}
            />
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
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Recent expenses"
          description={recentExpenses.length ? `${recentExpenses.length} saved locally` : 'Nothing saved yet'}
        />

        {isLoading ? (
          <AppCard style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Loading expenses…</Text>
          </AppCard>
        ) : null}

        {!isLoading && recentExpenses.length === 0 ? (
          <EmptyState
            title="No expenses yet"
            description="Add your first expense above. It will stay on this device for the MVP."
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
      </View>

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
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  summaryCard: {
    flexGrow: 1,
    flexBasis: 220,
    gap: Spacing.sm,
  },
  cardEyebrow: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  metric: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xxl,
    lineHeight: 38,
    fontWeight: '800',
  },
  helperText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  section: {
    gap: Spacing.md,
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
  expenseList: {
    gap: Spacing.sm,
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
});
