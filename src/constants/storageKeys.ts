export const STORAGE_KEYS = {
  ONBOARDING_COMPLETED: 'jdb:onboardingCompleted',
  USER_PROFILE: 'jdb:userProfile',
  SAVED_ADDRESS: 'jdb:savedAddress',
  SAVED_PHRASES: 'jdb:savedPhrases',
  SAVED_DOCUMENT_SUMMARIES: 'jdb:savedDocumentSummaries',
  SAVED_GROCERY_SCANS: 'jdb:savedGroceryScans',
  GARBAGE_SETTINGS: 'jdb:garbageSettings',
  EXPENSES: 'jdb:expenses',
  EMERGENCY_CHECKLIST: 'jdb:emergencyChecklist',
  MOVE_IN_CHECKLIST: 'jdb:moveInChecklist',
  REMINDER_SETTINGS: 'jdb:reminderSettings',
  AI_SETTINGS: 'jdb:aiSettings',
  AI_USAGE_LIMITS: 'jdb:aiUsageLimits',
  CLOUD_SYNC_SETTINGS: 'jdb:cloudSyncSettings',
  SETTINGS: 'jdb:settings',
  AI_HISTORY: 'jdb:aiHistory',
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];
