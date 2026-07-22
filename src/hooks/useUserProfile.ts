import { STORAGE_KEYS } from '@/constants/storageKeys';
import { useStoredState } from '@/hooks/useStoredState';
import type { UserProfile } from '@/types/user';

export function useUserProfile() {
  return useStoredState<UserProfile | null>(STORAGE_KEYS.USER_PROFILE, null);
}
