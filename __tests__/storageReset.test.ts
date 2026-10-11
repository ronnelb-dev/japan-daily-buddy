import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { deleteAllAppData } from '@/services/storage/storage';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { multiRemove: jest.fn() },
}));

it('removes every app-owned storage key, including checklist and onboarding data', async () => {
  (AsyncStorage.multiRemove as jest.Mock).mockResolvedValue(undefined);
  await deleteAllAppData();
  expect(AsyncStorage.multiRemove).toHaveBeenCalledWith(Object.values(STORAGE_KEYS));
  expect(Object.values(STORAGE_KEYS)).toEqual(expect.arrayContaining([
    STORAGE_KEYS.ONBOARDING_COMPLETED,
    STORAGE_KEYS.MOVE_IN_CHECKLIST,
    STORAGE_KEYS.EMERGENCY_CHECKLIST,
    STORAGE_KEYS.AI_USAGE_LIMITS,
  ]));
});
