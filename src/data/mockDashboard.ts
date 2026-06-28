import type { DashboardData } from '@/modules/dashboard/dashboard.types';

export const MOCK_DASHBOARD_DATA: DashboardData = {
  profile: {
    displayName: 'Ronnel',
  },
  today: {
    title: 'A simple plan for today',
    summary: 'Check tomorrow’s trash schedule and keep your emergency details easy to find.',
  },
  trashReminder: {
    category: 'Burnable trash',
    timing: 'Collection may be tomorrow morning',
    note: 'Put it out before 8:00 AM and confirm the rules with your city or ward.',
  },
  expenses: {
    weeklyTotalYen: 12_400,
    largestCategory: 'Food',
  },
  emergency: {
    title: 'Emergency help',
    description: 'Keep 119 for fire or ambulance and 110 for police within easy reach.',
  },
  moveIn: {
    completedTasks: 4,
    totalTasks: 7,
  },
  savedAddress: {
    label: 'Home in Tokyo',
    formattedAddress: '〒160-0022 東京都新宿区新宿1-2-3 サンプルハイツ201',
  },
  commonTools: [
    {
      id: 'clinic',
      title: 'Clinic Helper',
      description: 'Use Japanese phrases for symptoms and appointments.',
      icon: {
        name: { ios: 'cross.case.fill', android: 'medical_services', web: 'medical_services' },
        fallback: '医',
      },
    },
    {
      id: 'conversation',
      title: 'Conversation',
      description: 'Find simple Japanese for daily-life situations.',
      icon: {
        name: { ios: 'message.fill', android: 'chat', web: 'chat' },
        fallback: '会',
      },
    },
    {
      id: 'document',
      title: 'Document Help',
      description: 'Paste Japanese text for a mock summary.',
      icon: {
        name: { ios: 'doc.text.fill', android: 'description', web: 'description' },
        fallback: '文',
      },
    },
    {
      id: 'grocery',
      title: 'Grocery Label',
      description: 'See a simple mock explanation of Japanese labels.',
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
      title: 'Work Phrases',
      description: 'Practice useful Japanese phrases for part-time work.',
      icon: {
        name: { ios: 'briefcase.fill', android: 'work', web: 'work' },
        fallback: '働',
      },
    },
  ],
};
