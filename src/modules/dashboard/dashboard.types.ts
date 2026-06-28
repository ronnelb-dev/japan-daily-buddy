import type { SymbolViewProps } from 'expo-symbols';

export type DashboardIcon = {
  name: SymbolViewProps['name'];
  fallback: string;
};

export type DashboardTool = {
  id: string;
  title: string;
  description: string;
  icon: DashboardIcon;
};

export type DashboardData = {
  profile: {
    displayName: string;
  };
  today: {
    title: string;
    summary: string;
  };
  trashReminder: {
    category: string;
    timing: string;
    note: string;
  };
  expenses: {
    weeklyTotalYen: number;
    largestCategory: string;
  };
  emergency: {
    title: string;
    description: string;
  };
  moveIn: {
    completedTasks: number;
    totalTasks: number;
  };
  savedAddress?: {
    label: string;
    formattedAddress: string;
  };
  commonTools: DashboardTool[];
};
