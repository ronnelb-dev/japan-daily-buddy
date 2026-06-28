import { useCallback, useMemo } from 'react';

import { STORAGE_KEYS } from '@/constants/storageKeys';
import { useStoredState } from '@/hooks/useStoredState';
import type { Expense } from '@/modules/expenses/expenses.types';
import { normalizeStoredExpenses, sortRecentExpenses } from '@/modules/expenses/expenses.utils';

const EMPTY_EXPENSES: Expense[] = [];

export function useExpenses() {
  const storedState = useStoredState<Expense[]>(STORAGE_KEYS.EXPENSES, EMPTY_EXPENSES);
  const { value, save } = storedState;
  const expenses = useMemo(() => normalizeStoredExpenses(value), [value]);

  const addExpense = useCallback(
    async (expense: Expense) => {
      return save(sortRecentExpenses([expense, ...expenses]));
    },
    [expenses, save],
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      return save(expenses.filter((expense) => expense.id !== expenseId));
    },
    [expenses, save],
  );

  return {
    ...storedState,
    value: expenses,
    expenses,
    addExpense,
    deleteExpense,
  };
}
