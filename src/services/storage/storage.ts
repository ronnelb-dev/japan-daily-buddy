import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS, type StorageKey } from '@/constants/storageKeys';

export class StorageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'StorageError';
  }
}

export async function readStoredValue<T>(key: StorageKey): Promise<T | null> {
  try {
    const storedValue = await AsyncStorage.getItem(key);

    if (storedValue === null) return null;

    try {
      return JSON.parse(storedValue) as T;
    } catch (error) {
      throw new StorageError('Saved data could not be read. You can delete local data and try again.', {
        cause: error,
      });
    }
  } catch (error) {
    if (error instanceof StorageError) throw error;

    throw new StorageError('Local data could not be loaded. Please try again.', { cause: error });
  }
}

export async function writeStoredValue<T>(key: StorageKey, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    throw new StorageError('Your changes could not be saved on this device.', { cause: error });
  }
}

export async function removeStoredValue(key: StorageKey): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch (error) {
    throw new StorageError('Local data could not be removed. Please try again.', { cause: error });
  }
}

export async function deleteAllAppData(): Promise<void> {
  try {
    await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS));
  } catch (error) {
    throw new StorageError('Japan Daily Buddy data could not be deleted. Please try again.', {
      cause: error,
    });
  }
}
