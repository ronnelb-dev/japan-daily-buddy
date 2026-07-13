import { STORAGE_KEYS } from '@/constants/storageKeys';
import { useStoredState } from '@/hooks/useStoredState';

export function useOnboarding() {
  const { value: completed, isLoading, isSaving, error, save, reload } = useStoredState<boolean>(
    STORAGE_KEYS.ONBOARDING_COMPLETED,
    false,
  );

  const markCompleted = async () => save(true);
  const resetOnboarding = async () => save(false);

  return {
    completed,
    isLoading,
    isSaving,
    error,
    reload,
    markCompleted,
    resetOnboarding,
  };
}
