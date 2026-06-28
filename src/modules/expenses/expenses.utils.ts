import type {
  Expense,
  ExpenseCategory,
  ExpenseCategoryDefinition,
} from '@/modules/expenses/expenses.types';

export const EXPENSE_CATEGORIES: ExpenseCategoryDefinition[] = [
  { id: 'food', label: 'Food' },
  { id: 'transport', label: 'Transport' },
  { id: 'rent', label: 'Rent' },
  { id: 'utilities', label: 'Utilities' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'health', label: 'Health' },
  { id: 'other', label: 'Other' },
];

export function formatYen(amountYen: number) {
  return new Intl.NumberFormat('ja-JP', {
    style: 'currency',
    currency: 'JPY',
    maximumFractionDigits: 0,
  }).format(amountYen);
}

export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function isExpenseCategory(value: string): value is ExpenseCategory {
  return EXPENSE_CATEGORIES.some((category) => category.id === value);
}

export function getExpenseCategoryLabel(category: ExpenseCategory) {
  return EXPENSE_CATEGORIES.find((item) => item.id === category)?.label ?? 'Other';
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidTimestamp(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0 && !Number.isNaN(Date.parse(value));
}

function normalizeExpense(value: unknown): Expense | null {
  if (!isPlainRecord(value)) return null;

  const id = typeof value.id === 'string' ? value.id.trim() : '';
  const title = typeof value.title === 'string' ? value.title.trim() : '';
  const amountYen = value.amountYen;
  const category = value.category;
  const date = typeof value.date === 'string' ? value.date.trim() : '';
  const note = typeof value.note === 'string' ? value.note.trim() : '';
  const createdAt = typeof value.createdAt === 'string' ? value.createdAt : '';
  const updatedAt = typeof value.updatedAt === 'string' ? value.updatedAt : '';

  if (!id || !title) return null;
  if (typeof amountYen !== 'number' || !Number.isSafeInteger(amountYen) || amountYen <= 0) {
    return null;
  }
  if (typeof category !== 'string' || !isExpenseCategory(category)) return null;
  if (!isValidLocalDateString(date)) return null;
  if (!isValidTimestamp(createdAt) || !isValidTimestamp(updatedAt)) return null;

  return {
    id,
    title,
    amountYen,
    category,
    date,
    note: note || undefined,
    createdAt,
    updatedAt,
  };
}

export function normalizeStoredExpenses(value: unknown): Expense[] {
  if (!Array.isArray(value)) return [];

  return value.reduce<Expense[]>((expenses, item) => {
    const expense = normalizeExpense(item);

    return expense ? [...expenses, expense] : expenses;
  }, []);
}

function parseLocalDate(dateString: string) {
  const [year, month, day] = dateString.split('-').map(Number);

  if (!year || !month || !day) return null;

  return new Date(year, month - 1, day);
}

export function isValidLocalDateString(dateString: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) return false;

  const parsed = parseLocalDate(dateString);
  if (!parsed) return false;

  return getLocalDateString(parsed) === dateString;
}

function getCurrentWeekRange() {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dayOfWeek = start.getDay();
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

  start.setDate(start.getDate() - daysSinceMonday);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  return { start, end };
}

export function getWeeklyExpenseTotal(expenses: Expense[]) {
  const { start, end } = getCurrentWeekRange();

  return expenses.reduce((total, expense) => {
    const expenseDate = parseLocalDate(expense.date);

    if (!expenseDate || expenseDate < start || expenseDate > end) return total;

    return total + expense.amountYen;
  }, 0);
}

export function getMonthlyExpenseTotal(expenses: Expense[]) {
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();

  return expenses.reduce((total, expense) => {
    const expenseDate = parseLocalDate(expense.date);

    if (
      !expenseDate ||
      expenseDate.getFullYear() !== currentYear ||
      expenseDate.getMonth() !== currentMonth
    ) {
      return total;
    }

    return total + expense.amountYen;
  }, 0);
}

export function getTopExpenseCategory(expenses: Expense[]) {
  if (expenses.length === 0) return null;

  const totals = expenses.reduce<Record<ExpenseCategory, number>>(
    (result, expense) => ({
      ...result,
      [expense.category]: result[expense.category] + expense.amountYen,
    }),
    {
      food: 0,
      transport: 0,
      rent: 0,
      utilities: 0,
      shopping: 0,
      health: 0,
      other: 0,
    },
  );
  const largest = EXPENSE_CATEGORIES.reduce<ExpenseCategory | null>((current, category) => {
    if (!current) return category.id;

    return totals[category.id] > totals[current] ? category.id : current;
  }, null);

  if (!largest || totals[largest] <= 0) return null;

  return {
    category: largest,
    label: getExpenseCategoryLabel(largest),
    totalYen: totals[largest],
  };
}

export const getLargestExpenseCategory = getTopExpenseCategory;

export function sortRecentExpenses(expenses: Expense[]) {
  return [...expenses].sort((first, second) => {
    if (first.date !== second.date) return second.date.localeCompare(first.date);

    return second.createdAt.localeCompare(first.createdAt);
  });
}
