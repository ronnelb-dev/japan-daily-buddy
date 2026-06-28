import type {
  MoveInTask,
  MoveInTaskCategoryDefinition,
} from '@/modules/moveIn/moveIn.types';

export const MOVE_IN_TASK_CATEGORIES: MoveInTaskCategoryDefinition[] = [
  {
    id: 'cityHall',
    title: 'City hall',
    description: 'Residence registration and local municipal procedures.',
  },
  {
    id: 'apartment',
    title: 'Apartment',
    description: 'Home setup tasks for your room, building, and documents.',
  },
  {
    id: 'utilities',
    title: 'Utilities',
    description: 'Electricity, gas, water, and basic home services.',
  },
  {
    id: 'phoneInternet',
    title: 'Phone and internet',
    description: 'Connectivity tasks for daily life and work.',
  },
  {
    id: 'bankMoney',
    title: 'Bank and money',
    description: 'Payment and banking basics after moving in.',
  },
  {
    id: 'dailyLife',
    title: 'Daily life',
    description: 'Small local habits that make the first weeks easier.',
  },
];

export const MOCK_MOVE_IN_TASKS: MoveInTask[] = [
  {
    id: 'register-address',
    title: 'Register your address at city hall',
    description:
      'Bring your residence card and register your new address within the required local timeline.',
    category: 'cityHall',
  },
  {
    id: 'update-residence-card',
    title: 'Update your residence card address',
    description:
      'Confirm the new address is printed or recorded after your city hall procedure.',
    category: 'cityHall',
  },
  {
    id: 'learn-building-rules',
    title: 'Check building rules',
    description:
      'Read notes about trash area access, quiet hours, bike parking, delivery boxes, and shared spaces.',
    category: 'apartment',
  },
  {
    id: 'document-room-condition',
    title: 'Document room condition',
    description:
      'Take photos of existing scratches or damage and keep them with your lease documents.',
    category: 'apartment',
  },
  {
    id: 'start-electricity',
    title: 'Start electricity service',
    description:
      'Confirm your electricity contract or activation instructions from the provider or landlord.',
    category: 'utilities',
  },
  {
    id: 'start-gas-water',
    title: 'Confirm gas and water setup',
    description:
      'Gas may require an appointment. Water setup varies by building and municipality.',
    category: 'utilities',
  },
  {
    id: 'choose-sim-plan',
    title: 'Choose a phone or SIM plan',
    description:
      'Compare what documents are needed and whether the plan supports your payment method.',
    category: 'phoneInternet',
  },
  {
    id: 'arrange-home-internet',
    title: 'Arrange home internet',
    description:
      'Check if your apartment already has internet or if installation approval is needed.',
    category: 'phoneInternet',
  },
  {
    id: 'open-bank-account',
    title: 'Prepare for a bank account',
    description:
      'Requirements differ, but residence card, phone number, address, and personal seal may be requested.',
    category: 'bankMoney',
  },
  {
    id: 'set-payment-methods',
    title: 'Set up payment methods',
    description:
      'Prepare rent, utility, transit, and everyday payment options that work for your situation.',
    category: 'bankMoney',
  },
  {
    id: 'learn-trash-rules',
    title: 'Learn your local trash rules',
    description:
      'Check burnable, non-burnable, recycling, and oversized trash rules for your city or ward.',
    category: 'dailyLife',
  },
  {
    id: 'find-nearby-essentials',
    title: 'Find nearby essentials',
    description:
      'Save nearby grocery stores, clinic, pharmacy, station, police box, and evacuation information.',
    category: 'dailyLife',
  },
];
