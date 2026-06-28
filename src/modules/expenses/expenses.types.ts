export type ExpenseCategory =
  | 'food'
  | 'transport'
  | 'rent'
  | 'utilities'
  | 'shopping'
  | 'health'
  | 'other';

export type Expense = {
  id: string;
  title: string;
  amountYen: number;
  category: ExpenseCategory;
  date: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseCategoryDefinition = {
  id: ExpenseCategory;
  label: string;
};
