import {
  createDefaultCloudSyncSettings,
  normalizeCloudSyncSettings,
  withCloudSyncCategory,
  withCloudSyncPatch,
} from '@/types/cloudSync';

describe('cloud backup switches', () => {
  it('keeps ordinary categories enabled when sensitive backup is on', () => {
    const sensitive = { ...createDefaultCloudSyncSettings(), enabled: true, syncSensitiveData: true };
    const expenses = withCloudSyncCategory(sensitive, 'syncExpenses', true);
    const phrases = withCloudSyncCategory(expenses, 'syncSavedPhrases', true);
    const garbage = withCloudSyncCategory(phrases, 'syncGarbageSettings', true);
    const disabledExpenses = withCloudSyncCategory(garbage, 'syncExpenses', false);

    expect(disabledExpenses).toMatchObject({
      enabled: true,
      syncExpenses: false,
      syncSavedPhrases: true,
      syncGarbageSettings: true,
      syncSensitiveData: true,
    });
  });

  it('turns global backup off only after the last category is disabled', () => {
    const profile = withCloudSyncCategory(createDefaultCloudSyncSettings(), 'syncProfileSettings', true);
    expect(profile.enabled).toBe(true);
    expect(withCloudSyncCategory(profile, 'syncProfileSettings', false).enabled).toBe(false);
  });

  it('adds the new profile category safely to old saved settings', () => {
    expect(normalizeCloudSyncSettings({ enabled: true, syncExpenses: true }).syncProfileSettings).toBe(false);
  });

  it('preserves current ordinary switches when a stale screen enables sensitive backup', () => {
    const current = {
      ...createDefaultCloudSyncSettings(),
      enabled: true,
      syncProfileSettings: true,
      syncExpenses: true,
      syncSavedPhrases: true,
      syncGarbageSettings: true,
    };
    const next = withCloudSyncPatch(current, {
      syncSensitiveData: true,
      syncDocumentSummaries: false,
      syncGroceryScans: false,
      syncAiHistoryPreviews: false,
    });

    expect(next).toMatchObject({
      enabled: true,
      syncProfileSettings: true,
      syncExpenses: true,
      syncSavedPhrases: true,
      syncGarbageSettings: true,
      syncSensitiveData: true,
    });
  });

  it('keeps every category choice when sensitive consent changes', () => {
    const current = {
      ...createDefaultCloudSyncSettings(),
      enabled: true,
      syncExpenses: true,
      syncSavedPhrases: true,
      syncGarbageSettings: true,
      syncDocumentSummaries: true,
      syncGroceryScans: true,
      syncAiHistoryPreviews: true,
      syncSensitiveData: true,
    };

    const disabled = withCloudSyncPatch(current, { syncSensitiveData: false });
    const reenabled = withCloudSyncPatch(disabled, { syncSensitiveData: true });

    for (const settings of [disabled, reenabled]) {
      expect(settings).toMatchObject({
        syncExpenses: true,
        syncSavedPhrases: true,
        syncGarbageSettings: true,
        syncDocumentSummaries: true,
        syncGroceryScans: true,
        syncAiHistoryPreviews: true,
      });
    }
  });
});
