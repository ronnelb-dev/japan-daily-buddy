import { useEffect, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  Platform,
  Pressable,
  Modal,
  StyleSheet,
  Switch,
  Text,
  View,
  Share,
} from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { COPY } from '@/constants/copy';
import { useAiSettings } from '@/hooks/useAiSettings';
import { useAiHistory } from '@/hooks/useAiHistory';
import { useAiUsageLimits } from '@/hooks/useAiUsageLimits';
import { useAuth } from '@/hooks/useAuth';
import { useOnboarding } from '@/hooks/useOnboarding';
import { useGarbageSettingsSync } from '@/hooks/useGarbageSettingsSync';
import { useExpenseSync } from '@/hooks/useExpenseSync';
import { useSavedPhraseSync } from '@/hooks/useSavedPhraseSync';
import {
  backupProfileSettingsToCloud,
  restoreProfileSettingsFromCloud,
  setProfileSettingsBackupEnabled,
} from '@/services/sync/syncService';
import { restoreAllEnabledBackups } from '@/services/sync/restoreAllService';
import {
  getLastDocumentSummarySyncAt,
  pullDocumentSummariesFromCloud,
  syncDocumentSummariesToCloud,
} from '@/services/sync/documentSummarySyncService';
import {
  getLastGroceryScanSyncAt,
  pullGroceryScansFromCloud,
  syncGroceryScansToCloud,
} from '@/services/sync/groceryScanSyncService';
import {
  getLastAiHistoryPreviewSyncAt,
  pullAiHistoryPreviewsFromCloud,
  syncAiHistoryPreviewsToCloud,
} from '@/services/sync/aiHistorySyncService';
import { useStoredState } from '@/hooks/useStoredState';
import { useRouter } from 'expo-router';
import {
  requestNotificationPermissions,
} from '@/services/notifications/notificationService';
import {
  disableLocalReminder,
  enableLocalReminder,
  getReminderReadiness,
  sendDevelopmentTestNotification,
} from '@/services/notifications/reminderScheduler';
import { canUseGeminiBackend } from '@/services/api/aiClient';
import {
  createDefaultReminderSettings,
  normalizeReminderSettings,
  type ReminderSettings,
  type ReminderType,
} from '@/types/reminders';
import type { LanguagePreference, UserProfile } from '@/types/user';
import {
  createDefaultCloudSyncSettings,
  normalizeCloudSyncSettings,
  type CloudSyncSettings,
} from '@/types/cloudSync';
import {
  buildPrivacyExportPayload,
  deleteAllLocalPrivacyData,
  deleteCloudBackupData,
  deleteLocalDataCategory,
  deleteSensitiveCloudBackupData,
  PRIVACY_EXPORT_VERSION,
} from '@/services/privacy/privacyDataService';
import {
  createGarbageSettingsRecord,
  normalizeStoredGarbageSettings,
  toGarbageLocation,
  type GarbageSettingsRecord,
} from '@/types/garbageSettings';

type ProfileForm = {
  displayName: string;
  languagePreference: LanguagePreference;
  prefecture: string;
  city: string;
  ward: string;
  beginnerMode: boolean;
};

export type SettingsView =
  | 'home'
  | 'profile'
  | 'cloud-sync'
  | 'ai'
  | 'notifications'
  | 'privacy';

const DEFAULT_FORM: ProfileForm = {
  displayName: '',
  languagePreference: 'en',
  prefecture: '',
  city: '',
  ward: '',
  beginnerMode: true,
};

const LANGUAGE_OPTIONS: Array<{
  value: LanguagePreference;
  label: string;
  description: string;
}> = [
  { value: 'en', label: 'English', description: 'Simple English guidance' },
  { value: 'taglish', label: 'Taglish', description: 'Friendly English and Filipino mix' },
  { value: 'jp', label: 'Japanese', description: 'Saved for future Japanese UI support' },
];

const DEFAULT_REMINDER_SETTINGS = createDefaultReminderSettings();

type SyncAvailability = 'local-only' | 'cloud-off' | 'sensitive-off' | 'off' | 'on';
type HistorySyncAvailability = 'local-only' | 'cloud-off' | 'sensitive-off' | 'off' | 'on';

const REMINDER_OPTIONS: Array<{
  type: ReminderType;
  label: string;
  description: string;
  scheduleDescription: (settings: ReminderSettings) => string;
  disabled?: boolean;
}> = [
  {
    type: 'trashReminder',
    label: 'Trash reminders',
    description: 'Uses your selected sample city or ward and mock collection rules.',
    scheduleDescription: (settings) =>
      `Schedules evening-before reminders at ${settings.trashReminderEveningTime} and morning-of reminders at ${settings.trashReminderMorningTime}.`,
  },
  {
    type: 'moveInReminder',
    label: 'Move-in task reminders',
    description: 'Prepared for future move-in task due dates.',
    scheduleDescription: () => 'Not scheduled yet. Move-in tasks do not have due dates yet.',
    disabled: true,
  },
  {
    type: 'emergencyBagReminder',
    label: 'Emergency bag reminder',
    description: 'A monthly local reminder to review your emergency bag and contacts.',
    scheduleDescription: () => 'Schedules monthly on day 1 at 10:00.',
  },
  {
    type: 'weeklyExpenseReview',
    label: 'Weekly expense review',
    description: 'A weekly local reminder to review spending in Japan.',
    scheduleDescription: (settings) =>
      `Schedules every ${settings.weeklyExpenseReviewDay} at ${settings.weeklyExpenseReviewTime}.`,
  },
];

function getReminderEnabled(settings: ReminderSettings, reminderType: ReminderType) {
  switch (reminderType) {
    case 'trashReminder':
      return settings.trashRemindersEnabled;
    case 'moveInReminder':
      return settings.moveInRemindersEnabled;
    case 'emergencyBagReminder':
      return settings.emergencyBagReminderEnabled;
    case 'weeklyExpenseReview':
      return settings.weeklyExpenseReviewEnabled;
  }
}

function formFromProfile(profile: UserProfile | null): ProfileForm {
  if (!profile) return DEFAULT_FORM;

  return {
    displayName: profile.displayName,
    languagePreference: profile.languagePreference,
    prefecture: profile.prefecture ?? '',
    city: profile.city ?? '',
    ward: profile.ward ?? '',
    beginnerMode: profile.beginnerMode,
  };
}

function SettingsSummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function SettingsChoice({
  label,
  description,
  selected,
  onPress,
}: {
  label: string;
  description: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        selected && styles.choiceSelected,
        pressed && styles.choicePressed,
      ]}>
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
      <View style={styles.choiceCopy}>
        <Text style={styles.choiceLabel}>{label}</Text>
        <Text style={styles.choiceDescription}>{description}</Text>
      </View>
    </Pressable>
  );
}

function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <SectionHeader title={title} description={description} />
      {children}
    </View>
  );
}

function SettingsLinkRow({
  title,
  description,
  value,
  onPress,
}: {
  title: string;
  description: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.settingsLinkRow, pressed && styles.choicePressed]}>
      <View style={styles.settingsLinkCopy}>
        <Text style={styles.settingsLinkTitle}>{title}</Text>
        <Text style={styles.settingsLinkDescription}>{description}</Text>
      </View>
      <View style={styles.settingsLinkValueWrap}>
        <Text style={styles.settingsLinkValue}>{value}</Text>
        <Text style={styles.settingsLinkChevron}>›</Text>
      </View>
    </Pressable>
  );
}

type SensitiveBackupStatus = 'local-only' | 'cloud-off' | 'off' | 'on';

function getSensitiveBackupStatusLabel(status: SensitiveBackupStatus) {
  switch (status) {
    case 'local-only':
      return 'Local only';
    case 'cloud-off':
      return 'Cloud backup off';
    case 'off':
      return 'Sensitive backup off';
    case 'on':
      return 'Sensitive backup enabled';
  }
}

function getSensitiveBackupStatus(
  user: ReturnType<typeof useAuth>['user'] | null,
  syncSettings: CloudSyncSettings,
): SensitiveBackupStatus {
  if (!user) return 'local-only';
  if (!syncSettings.enabled) return 'cloud-off';
  return syncSettings.syncSensitiveData ? 'on' : 'off';
}

function getGrocerySyncStatusLabel(status: SyncAvailability) {
  switch (status) {
    case 'local-only':
      return 'Local only';
    case 'cloud-off':
      return 'Cloud backup off';
    case 'sensitive-off':
      return 'Sensitive backup off';
    case 'off':
      return 'Sync off';
    case 'on':
      return 'Sensitive backup on';
  }
}

function getAiHistorySyncStatusLabel(status: HistorySyncAvailability) {
  switch (status) {
    case 'local-only':
      return 'Local only';
    case 'cloud-off':
      return 'Cloud backup off';
    case 'sensitive-off':
      return 'Sensitive backup off';
    case 'off':
      return 'Sync off';
    case 'on':
      return 'Sensitive backup on';
  }
}

export function SettingsScreen({ view = 'home' }: { view?: SettingsView }) {
  const {
    value: storedProfile,
    isLoading,
    isSaving,
    error: storageError,
    reload,
    save,
  } = useStoredState<UserProfile | null>(STORAGE_KEYS.USER_PROFILE, null);
  const {
    value: storedGarbageSettings,
    save: saveGarbageSettings,
  } = useStoredState<GarbageSettingsRecord | null>(STORAGE_KEYS.GARBAGE_SETTINGS, null);
  const {
    value: storedReminderSettings,
    isLoading: isLoadingReminderSettings,
    isSaving: isSavingReminderSettings,
    error: reminderStorageError,
    reload: reloadReminderSettings,
    save: saveReminderSettings,
  } = useStoredState<ReminderSettings>(
    STORAGE_KEYS.REMINDER_SETTINGS,
    DEFAULT_REMINDER_SETTINGS,
  );
  const {
    value: aiSettings,
    isLoading: isLoadingAiSettings,
    isSaving: isSavingAiSettings,
    error: aiStorageError,
    reload: reloadAiSettings,
    save: saveAiSettings,
  } = useAiSettings();
  const {
    aiHistory,
    isLoading: isLoadingAiHistory,
    isSaving: isSavingAiHistory,
    error: aiHistoryError,
    reload: reloadAiHistory,
    clearAiHistory,
  } = useAiHistory();
  const {
    usageState,
    getRemainingTextRequests,
    getRemainingImageRequests,
    error: aiUsageError,
  } = useAiUsageLimits();
  const { user, loading: isLoadingAuth, authAvailable, signOut } = useAuth();
  const {
    syncSettings: expenseSyncSettings,
    isRefreshing: isLoadingExpenseSync,
    isSyncing: isSavingExpenseSync,
    error: expenseSyncError,
    enableBackup,
    disableBackup,
    syncNow,
    refresh: refreshExpenseSync,
  } = useExpenseSync();
  const {
    syncSettings: savedPhraseSyncSettings,
    isRefreshing: isLoadingSavedPhraseSync,
    isSyncing: isSavingSavedPhraseSync,
    error: savedPhraseSyncError,
    enableBackup: enableSavedPhraseBackup,
    disableBackup: disableSavedPhraseBackup,
    syncNow: syncSavedPhrasesNow,
    refresh: refreshSavedPhraseSync,
  } = useSavedPhraseSync();
  const {
    syncSettings: garbageSyncSettings,
    isRefreshing: isLoadingGarbageSync,
    isSyncing: isSavingGarbageSync,
    error: garbageSyncError,
    enableBackup: enableGarbageSettingsBackup,
    disableBackup: disableGarbageSettingsBackup,
    syncNow: syncGarbageSettingsNow,
    refresh: refreshGarbageSync,
  } = useGarbageSettingsSync();
  const {
    value: storedCloudSyncSettings,
    isLoading: isLoadingCloudSyncSettings,
    isSaving: isSavingCloudSyncSettings,
    save: saveCloudSyncSettings,
    reload: reloadCloudSyncSettings,
  } = useStoredState<CloudSyncSettings>(
    STORAGE_KEYS.CLOUD_SYNC_SETTINGS,
    createDefaultCloudSyncSettings(),
  );
  const router = useRouter();
  const { resetOnboarding } = useOnboarding();
  const geminiBackendAvailable = canUseGeminiBackend();
  const [form, setForm] = useState<ProfileForm>(DEFAULT_FORM);
  const [displayNameError, setDisplayNameError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'saved' | 'deleted'>('idle');
  const [reminderStatus, setReminderStatus] = useState<{
    variant: 'success' | 'warning' | 'danger';
    title: string;
    description: string;
  } | null>(null);
  const [aiStatus, setAiStatus] = useState<{
    variant: 'success' | 'warning' | 'danger';
    title: string;
    description: string;
  } | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [expenseSyncBanner, setExpenseSyncBanner] = useState<string | null>(null);
  const [activeReminderType, setActiveReminderType] = useState<ReminderType | null>(null);
  const [isSendingTestNotification, setIsSendingTestNotification] = useState(false);
  const [privacyActionInProgress, setPrivacyActionInProgress] = useState<string | null>(null);
  const [privacyActionBanner, setPrivacyActionBanner] = useState<string | null>(null);
  const [privacyActionError, setPrivacyActionError] = useState<string | null>(null);
  const [savedPhraseSyncBanner, setSavedPhraseSyncBanner] = useState<string | null>(null);
  const [garbageSyncBanner, setGarbageSyncBanner] = useState<string | null>(null);
  const [profileSyncBanner, setProfileSyncBanner] = useState<{ variant: 'success' | 'warning' | 'danger'; text: string } | null>(null);
  const [profileSyncBusy, setProfileSyncBusy] = useState(false);
  const [restoreAllBusy, setRestoreAllBusy] = useState(false);
  const [restoreAllBanner, setRestoreAllBanner] = useState<{
    variant: 'success' | 'warning' | 'danger'; text: string;
  } | null>(null);
  const [isSensitiveBackupModalVisible, setIsSensitiveBackupModalVisible] = useState(false);
  const [isSavingSensitiveBackup, setIsSavingSensitiveBackup] = useState(false);
  const [isDocumentSummaryModalVisible, setIsDocumentSummaryModalVisible] = useState(false);
  const [isSavingDocumentSummarySync, setIsSavingDocumentSummarySync] = useState(false);
  const [isGrocerySyncModalVisible, setIsGrocerySyncModalVisible] = useState(false);
  const [isSavingGrocerySync, setIsSavingGrocerySync] = useState(false);
  const [isAiHistorySyncModalVisible, setIsAiHistorySyncModalVisible] = useState(false);
  const [isSavingAiHistorySync, setIsSavingAiHistorySync] = useState(false);
  const [aiHistorySyncBanner, setAiHistorySyncBanner] = useState<string | null>(null);
  const reminderSettings = normalizeReminderSettings(storedReminderSettings);
  const garbageSettings = normalizeStoredGarbageSettings(storedGarbageSettings);
  const cloudSyncSettings = normalizeCloudSyncSettings(storedCloudSyncSettings);
  const [lastDocumentSummarySyncedAt, setLastDocumentSummarySyncedAt] = useState<string | null>(
    cloudSyncSettings.lastDocumentSummarySyncedAt ?? null,
  );
  const [lastGroceryScanSyncedAt, setLastGroceryScanSyncedAt] = useState<string | null>(
    cloudSyncSettings.lastGroceryScanSyncedAt ?? null,
  );
  const [lastAiHistoryPreviewSyncedAt, setLastAiHistoryPreviewSyncedAt] = useState<string | null>(
    cloudSyncSettings.lastAiHistoryPreviewSyncedAt ?? null,
  );
  const sensitiveBackupStatus = getSensitiveBackupStatus(user, cloudSyncSettings);
  const sensitiveBackupStatusLabel = getSensitiveBackupStatusLabel(sensitiveBackupStatus);
  const expenseBackupOn = Boolean(user && expenseSyncSettings.syncExpenses);
  const savedPhraseBackupOn = Boolean(user && savedPhraseSyncSettings.syncSavedPhrases);
  const garbageSettingsBackupOn = Boolean(user && garbageSyncSettings.syncGarbageSettings);
  const canEnableSensitiveBackup = Boolean(user) && cloudSyncSettings.enabled;
  const canEnableDocumentSummarySync =
    Boolean(user) && cloudSyncSettings.enabled && cloudSyncSettings.syncSensitiveData;
  const canEnableGroceryScanSync =
    Boolean(user) && cloudSyncSettings.enabled && cloudSyncSettings.syncSensitiveData;
  const canEnableAiHistorySync =
    Boolean(user) && cloudSyncSettings.enabled && cloudSyncSettings.syncSensitiveData;
  const grocerySyncStatus: SyncAvailability = !user
    ? 'local-only'
    : !cloudSyncSettings.enabled
      ? 'cloud-off'
      : !cloudSyncSettings.syncSensitiveData
        ? 'sensitive-off'
        : cloudSyncSettings.syncGroceryScans
          ? 'on'
          : 'off';
  const grocerySyncStatusLabel = getGrocerySyncStatusLabel(grocerySyncStatus);
  const aiHistorySyncStatus: HistorySyncAvailability = !user
    ? 'local-only'
    : !cloudSyncSettings.enabled
      ? 'cloud-off'
      : !cloudSyncSettings.syncSensitiveData
        ? 'sensitive-off'
        : cloudSyncSettings.syncAiHistoryPreviews
          ? 'on'
          : 'off';
  const aiHistorySyncStatusLabel = getAiHistorySyncStatusLabel(aiHistorySyncStatus);

  useEffect(() => {
    setLastDocumentSummarySyncedAt(cloudSyncSettings.lastDocumentSummarySyncedAt ?? null);
  }, [cloudSyncSettings.lastDocumentSummarySyncedAt]);

  useEffect(() => {
    setLastGroceryScanSyncedAt(cloudSyncSettings.lastGroceryScanSyncedAt ?? null);
  }, [cloudSyncSettings.lastGroceryScanSyncedAt]);

  useEffect(() => {
    setLastAiHistoryPreviewSyncedAt(cloudSyncSettings.lastAiHistoryPreviewSyncedAt ?? null);
  }, [cloudSyncSettings.lastAiHistoryPreviewSyncedAt]);

  useEffect(() => {
    if (!isLoading) {
      setForm(formFromProfile(storedProfile));
    }
  }, [isLoading, storedProfile]);

  const updateField = <Key extends keyof ProfileForm>(key: Key, value: ProfileForm[Key]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setStatus('idle');

    if (key === 'displayName' && typeof value === 'string' && value.trim()) {
      setDisplayNameError(null);
    }
  };

  const handleSave = async () => {
    const displayName = form.displayName.trim();

    if (!displayName) {
      setDisplayNameError('Enter the name you want the app to use.');
      return;
    }

    const now = new Date().toISOString();
    const nextProfile: UserProfile = {
      displayName,
      languagePreference: form.languagePreference,
      prefecture: form.prefecture.trim() || undefined,
      city: form.city.trim() || undefined,
      ward: form.ward.trim() || undefined,
      beginnerMode: form.beginnerMode,
      createdAt: storedProfile?.createdAt ?? now,
      updatedAt: now,
    };

    const didSave = await save(nextProfile);

    if (didSave) {
      const nextLocation =
        form.prefecture.trim() && form.city.trim() && form.ward.trim()
          ? createGarbageSettingsRecord(
              {
                prefecture: form.prefecture.trim(),
                city: form.city.trim(),
                ward: form.ward.trim(),
              },
              garbageSettings?.selectedCategories ?? [],
              garbageSettings ?? undefined,
            )
          : null;

      if (nextLocation) {
        await saveGarbageSettings(nextLocation);

        if (reminderSettings.trashRemindersEnabled) {
          const disabledReminder = await disableLocalReminder('trashReminder', reminderSettings);
          const enabledReminder = await enableLocalReminder('trashReminder', disabledReminder);
          await saveReminderSettings(enabledReminder.settings);
          await reloadReminderSettings();
        }
      }

      setForm(formFromProfile(nextProfile));
      setDisplayNameError(null);
      setStatus('saved');
    }
  };

  const handleToggleReminder = async (reminderType: ReminderType, shouldEnable: boolean) => {
    const reminderOption = REMINDER_OPTIONS.find((option) => option.type === reminderType);
    if (!reminderOption || reminderOption.disabled || activeReminderType) return;

    setActiveReminderType(reminderType);
    setReminderStatus(null);

    try {
      const currentSettings = normalizeReminderSettings(storedReminderSettings);

      if (!shouldEnable) {
        const nextSettings = await disableLocalReminder(reminderType, currentSettings);
        const didSave = await saveReminderSettings(nextSettings);

        if (didSave) {
          setReminderStatus({
            variant: 'success',
            title: 'Reminder turned off',
            description: `${reminderOption.label} was disabled on this device.`,
          });
        }
        return;
      }

      const readiness = await getReminderReadiness(reminderType);

      if (!readiness.ready) {
        setReminderStatus({
          variant: 'warning',
          title: readiness.title ?? 'Reminder is not ready yet',
          description:
            readiness.message ?? 'This reminder needs a little more local setup before scheduling.',
        });
        return;
      }

      const permissionResult = await requestNotificationPermissions();

      if (!permissionResult.granted) {
        setReminderStatus({
          variant: 'warning',
          title: 'Notifications are disabled',
          description:
            permissionResult.error ??
            'Japan Daily Buddy could not enable this reminder because notification permission was not granted.',
        });
        return;
      }

      const result = await enableLocalReminder(reminderType, currentSettings);
      const nextSettings = result.settings;
      const didSave = await saveReminderSettings(nextSettings);

      if (!didSave) {
        await disableLocalReminder(reminderType, nextSettings);
        return;
      }

      setReminderStatus({
        variant: 'success',
        title: 'Local reminder enabled',
        description: result.message,
      });
    } catch (caughtError) {
      setReminderStatus({
        variant: 'danger',
        title: 'Reminder could not be updated',
        description:
          caughtError instanceof Error
            ? caughtError.message
            : 'This reminder could not be updated right now.',
      });
    } finally {
      setActiveReminderType(null);
    }
  };

  const handleEnableSensitiveBackup = async () => {
    if (!canEnableSensitiveBackup || isSavingSensitiveBackup || isSavingCloudSyncSettings) return;

    setIsSavingSensitiveBackup(true);

    try {
      const nextSettings: CloudSyncSettings = {
        ...cloudSyncSettings,
        syncSensitiveData: true,
        syncDocumentSummaries: false,
        syncGroceryScans: false,
        syncAiHistoryPreviews: false,
        updatedAt: new Date().toISOString(),
      };

      const didSave = await saveCloudSyncSettings(nextSettings);
      if (didSave) {
        setIsSensitiveBackupModalVisible(false);
      }
    } finally {
      setIsSavingSensitiveBackup(false);
    }
  };

  const handleDisableSensitiveBackup = async () => {
    if (isSavingSensitiveBackup || isSavingCloudSyncSettings) return;

    setIsSavingSensitiveBackup(true);

    try {
      const nextSettings: CloudSyncSettings = {
        ...cloudSyncSettings,
        syncSensitiveData: false,
        syncDocumentSummaries: false,
        syncGroceryScans: false,
        syncAiHistoryPreviews: false,
        updatedAt: new Date().toISOString(),
      };

      await saveCloudSyncSettings(nextSettings);
    } finally {
      setIsSavingSensitiveBackup(false);
    }
  };

  const handleSensitiveBackupToggle = async (value: boolean) => {
    if (value) {
      if (!canEnableSensitiveBackup) return;
      setIsSensitiveBackupModalVisible(true);
      return;
    }

    await handleDisableSensitiveBackup();
  };

  const handleCloseSensitiveBackupModal = () => {
    if (isSavingSensitiveBackup) return;
    setIsSensitiveBackupModalVisible(false);
  };

  const handleEnableDocumentSummarySync = async () => {
    if (!canEnableDocumentSummarySync || isSavingDocumentSummarySync || isSavingCloudSyncSettings) return;

    setIsSavingDocumentSummarySync(true);

    try {
      const nextSettings: CloudSyncSettings = {
        ...cloudSyncSettings,
        syncDocumentSummaries: true,
        updatedAt: new Date().toISOString(),
      };

      const didSave = await saveCloudSyncSettings(nextSettings);
      if (didSave) {
        setIsDocumentSummaryModalVisible(false);
      }
    } finally {
      setIsSavingDocumentSummarySync(false);
    }
  };

  const handleDisableDocumentSummarySync = async () => {
    if (isSavingDocumentSummarySync || isSavingCloudSyncSettings) return;

    setIsSavingDocumentSummarySync(true);

    try {
      const nextSettings: CloudSyncSettings = {
        ...cloudSyncSettings,
        syncDocumentSummaries: false,
        updatedAt: new Date().toISOString(),
      };

      await saveCloudSyncSettings(nextSettings);
    } finally {
      setIsSavingDocumentSummarySync(false);
    }
  };

  const handleDocumentSummarySyncToggle = async (value: boolean) => {
    if (value) {
      if (!canEnableDocumentSummarySync) return;
      setIsDocumentSummaryModalVisible(true);
      return;
    }

    await handleDisableDocumentSummarySync();
  };

  const handleCloseDocumentSummaryModal = () => {
    if (isSavingDocumentSummarySync) return;
    setIsDocumentSummaryModalVisible(false);
  };

  const handleEnableGroceryScanSync = async () => {
    if (!canEnableGroceryScanSync || isSavingGrocerySync || isSavingCloudSyncSettings) return;

    setIsSavingGrocerySync(true);

    try {
      const nextSettings: CloudSyncSettings = {
        ...cloudSyncSettings,
        syncGroceryScans: true,
        updatedAt: new Date().toISOString(),
      };

      const didSave = await saveCloudSyncSettings(nextSettings);
      if (didSave) {
        setIsGrocerySyncModalVisible(false);
      }
    } finally {
      setIsSavingGrocerySync(false);
    }
  };

  const handleDisableGroceryScanSync = async () => {
    if (isSavingGrocerySync || isSavingCloudSyncSettings) return;

    setIsSavingGrocerySync(true);

    try {
      const nextSettings: CloudSyncSettings = {
        ...cloudSyncSettings,
        syncGroceryScans: false,
        updatedAt: new Date().toISOString(),
      };

      await saveCloudSyncSettings(nextSettings);
    } finally {
      setIsSavingGrocerySync(false);
    }
  };

  const handleGroceryScanSyncToggle = async (value: boolean) => {
    if (value) {
      if (!canEnableGroceryScanSync) return;
      setIsGrocerySyncModalVisible(true);
      return;
    }

    await handleDisableGroceryScanSync();
  };

  const handleCloseGroceryScanModal = () => {
    if (isSavingGrocerySync) return;
    setIsGrocerySyncModalVisible(false);
  };

  const handleSyncGroceryScansNow = async () => {
    if (!canEnableGroceryScanSync || isSavingGrocerySync) return;

    setIsSavingGrocerySync(true);

    try {
      const pushResult = await syncGroceryScansToCloud();
      if (!pushResult.ok) {
        throw new Error(pushResult.error ?? 'Grocery scan backup could not be uploaded.');
      }

      const pullResult = await pullGroceryScansFromCloud();
      if (!pullResult.ok) {
        throw new Error(pullResult.error ?? 'Grocery scan backup could not be restored.');
      }

      const updatedAt = await getLastGroceryScanSyncAt();
      setLastGroceryScanSyncedAt(updatedAt ?? pullResult.syncedAt ?? null);
    } catch (caughtError) {
      Alert.alert(
        'Grocery scan sync issue',
        caughtError instanceof Error ? caughtError.message : 'Grocery scans could not be synced.',
      );
    } finally {
      setIsSavingGrocerySync(false);
    }
  };

  const handleEnableAiHistorySync = async () => {
    if (!canEnableAiHistorySync || isSavingAiHistorySync || isSavingCloudSyncSettings) return;

    setIsSavingAiHistorySync(true);

    try {
      const nextSettings: CloudSyncSettings = {
        ...cloudSyncSettings,
        syncAiHistoryPreviews: true,
        updatedAt: new Date().toISOString(),
      };

      const didSave = await saveCloudSyncSettings(nextSettings);
      if (didSave) {
        setIsAiHistorySyncModalVisible(false);
      }
    } finally {
      setIsSavingAiHistorySync(false);
    }
  };

  const handleDisableAiHistorySync = async () => {
    if (isSavingAiHistorySync || isSavingCloudSyncSettings) return;

    setIsSavingAiHistorySync(true);

    try {
      const nextSettings: CloudSyncSettings = {
        ...cloudSyncSettings,
        syncAiHistoryPreviews: false,
        updatedAt: new Date().toISOString(),
      };

      await saveCloudSyncSettings(nextSettings);
    } finally {
      setIsSavingAiHistorySync(false);
    }
  };

  const handleAiHistorySyncToggle = async (value: boolean) => {
    setAiHistorySyncBanner(null);
    if (value) {
      if (!canEnableAiHistorySync) return;
      setIsAiHistorySyncModalVisible(true);
      return;
    }

    await handleDisableAiHistorySync();
  };

  const handleCloseAiHistorySyncModal = () => {
    if (isSavingAiHistorySync) return;
    setIsAiHistorySyncModalVisible(false);
  };

  const handleSyncAiHistoryPreviewsNow = async () => {
    if (!canEnableAiHistorySync || isSavingAiHistorySync) return;

    setIsSavingAiHistorySync(true);
    setAiHistorySyncBanner(null);

    try {
      const pushResult = await syncAiHistoryPreviewsToCloud();
      if (!pushResult.ok) {
        throw new Error(pushResult.error ?? 'AI history backup could not be uploaded.');
      }

      const pullResult = await pullAiHistoryPreviewsFromCloud();
      if (!pullResult.ok) {
        throw new Error(pullResult.error ?? 'AI history backup could not be restored.');
      }

      const updatedAt = await getLastAiHistoryPreviewSyncAt();
      setLastAiHistoryPreviewSyncedAt(updatedAt ?? pullResult.syncedAt ?? null);
    } catch (caughtError) {
      const message =
        caughtError instanceof Error ? caughtError.message : 'AI history could not be synced.';
      setAiHistorySyncBanner(message);
      Alert.alert('AI history sync issue', message);
    } finally {
      setIsSavingAiHistorySync(false);
    }
  };

  const handleSyncDocumentSummariesNow = async () => {
    if (!canEnableDocumentSummarySync || isSavingDocumentSummarySync) return;

    setIsSavingDocumentSummarySync(true);

    try {
      const pushResult = await syncDocumentSummariesToCloud();
      if (!pushResult.ok) {
        throw new Error(pushResult.error ?? 'Document summary backup could not be uploaded.');
      }

      const pullResult = await pullDocumentSummariesFromCloud();
      if (!pullResult.ok) {
        throw new Error(pullResult.error ?? 'Document summary backup could not be restored.');
      }

      const updatedAt = await getLastDocumentSummarySyncAt();
      setLastDocumentSummarySyncedAt(updatedAt ?? pullResult.syncedAt ?? null);
    } catch (caughtError) {
      Alert.alert(
        'Document summary sync issue',
        caughtError instanceof Error ? caughtError.message : 'Document summaries could not be synced.',
      );
    } finally {
      setIsSavingDocumentSummarySync(false);
    }
  };

  const handleSendTestNotification = async () => {
    if (isSendingTestNotification) return;

    setIsSendingTestNotification(true);
    setReminderStatus(null);

    try {
      const permissionResult = await requestNotificationPermissions();

      if (!permissionResult.granted) {
        setReminderStatus({
          variant: 'warning',
          title: 'Notifications are disabled',
          description:
            permissionResult.error ??
            'Japan Daily Buddy could not send a test notification because permission was not granted.',
        });
        return;
      }

      await sendDevelopmentTestNotification();
      setReminderStatus({
        variant: 'success',
        title: 'Test notification scheduled',
        description: 'A development-only test notification should appear in about 5 seconds.',
      });
    } catch (caughtError) {
      setReminderStatus({
        variant: 'danger',
        title: 'Test notification failed',
        description:
          caughtError instanceof Error
            ? caughtError.message
            : 'The test notification could not be scheduled right now.',
      });
    } finally {
      setIsSendingTestNotification(false);
    }
  };

  const handleToggleRealAi = async (enabled: boolean) => {
    if (enabled && !geminiBackendAvailable) {
      setAiStatus({
        variant: 'warning',
        title: 'Gemini AI is unavailable',
        description: COPY.ai.unavailable,
      });
      return;
    }

    const nextSettings = {
      ...aiSettings,
      realAiEnabled: enabled,
      updatedAt: new Date().toISOString(),
    };

    const saved = await saveAiSettings(nextSettings);
    if (saved) {
      setAiStatus({
        variant: 'success',
        title: enabled ? 'Gemini AI enabled' : 'Gemini AI disabled',
        description: enabled
          ? aiSettings.requireConfirmationBeforeSending
            ? 'Gemini text and image actions are available and will ask before sending each request online.'
            : 'Gemini text and image actions are available and send online when tapped without a separate confirmation.'
          : 'Mock mode stays the default.',
      });
    }
  };

  const confirmPrivacyAction = (title: string, message: string, confirmLabel: string) => {
    return new Promise<boolean>((resolve) => {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.confirm === 'function') {
        resolve(window.confirm(message));
        return;
      }

      Alert.alert(
        title,
        message,
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => resolve(false),
          },
          {
            text: confirmLabel,
            style: 'destructive',
            onPress: () => resolve(true),
          },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
  };

  const setPrivacySuccess = (message: string) => {
    setPrivacyActionError(null);
    setPrivacyActionBanner(message);
  };

  const setPrivacyFailure = (message: string) => {
    setPrivacyActionBanner(null);
    setPrivacyActionError(message);
  };

  const handleExportLocalData = async () => {
    if (privacyActionInProgress) return;

    setPrivacyActionError(null);
    setPrivacyActionBanner(null);
    setPrivacyActionInProgress('export');

    try {
      const payload = await buildPrivacyExportPayload();
      const json = JSON.stringify(payload, null, 2);
      const fileName = `japan-daily-buddy-export-${new Date(payload.exportedAt).toISOString().replace(/[:.]/g, '-')}.json`;

      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        anchor.click();
        URL.revokeObjectURL(url);
      } else {
        await Share.share({
          title: 'Japan Daily Buddy export',
          message: json,
        });
      }

      setPrivacySuccess('Local data export is ready.');
    } catch (caughtError) {
      setPrivacyFailure(
        caughtError instanceof Error ? caughtError.message : 'Local data could not be exported.',
      );
    } finally {
      setPrivacyActionInProgress(null);
    }
  };

  const handleDeleteLocalDataCategory = async (
    category: Parameters<typeof deleteLocalDataCategory>[0],
    label: string,
    successMessage: string,
  ) => {
    if (privacyActionInProgress) return;

    const confirmed = await confirmPrivacyAction(
      `Delete ${label}?`,
      `This will delete ${label.toLowerCase()} stored on this device. Cloud backup data will not be deleted unless you choose cloud deletion separately.\n\nThis cannot be undone.`,
      `Delete ${label}`,
    );

    if (!confirmed) return;

    setPrivacyActionError(null);
    setPrivacyActionBanner(null);
    setPrivacyActionInProgress(category);

    try {
      await deleteLocalDataCategory(category);
      if (category === 'aiHistory') {
        setStatus('deleted');
      }
      if (category === 'profile') {
        setForm(DEFAULT_FORM);
        setDisplayNameError(null);
      }
      if (category === 'reminderSettings') {
        await reloadReminderSettings();
      }
      setPrivacySuccess(successMessage);
    } catch (caughtError) {
      setPrivacyFailure(
        caughtError instanceof Error ? caughtError.message : `${label} could not be deleted.`,
      );
    } finally {
      setPrivacyActionInProgress(null);
    }
  };

  const handleDeleteAllLocalData = async () => {
    if (privacyActionInProgress) return;

    const confirmed = await confirmPrivacyAction(
      'Delete all local app data?',
      'This will delete all app data stored on this device, cancel reminders, and sign out here. Cloud backup data will remain until you delete it separately.\n\nThis cannot be undone.',
      'Delete all local data',
    );

    if (!confirmed) return;

    setPrivacyActionError(null);
    setPrivacyActionBanner(null);
    setPrivacyActionInProgress('all-local');

    try {
      await deleteAllLocalPrivacyData();
      setForm(DEFAULT_FORM);
      setReminderStatus(null);
      setDisplayNameError(null);
      setStatus('deleted');
      await reload();
      setPrivacySuccess('All local app data was deleted and this device was signed out.');
      router.replace('/onboarding');
    } catch (caughtError) {
      setPrivacyFailure(
        caughtError instanceof Error ? caughtError.message : 'Local data could not be deleted.',
      );
    } finally {
      setPrivacyActionInProgress(null);
    }
  };

  const handleDeleteCloudBackupData = async () => {
    if (privacyActionInProgress || !user) return;

    const confirmed = await confirmPrivacyAction(
      'Delete cloud backup data?',
      'This will delete backed-up expenses, phrases, garbage settings, profile, and app preferences from your account, then turn off those backup switches. Local data on this device will remain.\n\nThis cannot be undone.',
      'Delete cloud backup',
    );

    if (!confirmed) return;

    setPrivacyActionError(null);
    setPrivacyActionBanner(null);
    setPrivacyActionInProgress('cloud-backup');

    try {
      const result = await deleteCloudBackupData();
      await Promise.all([
        reloadCloudSyncSettings(),
        refreshExpenseSync(),
        refreshSavedPhraseSync(),
        refreshGarbageSync(),
      ]);
      if (!result.ok) {
        throw new Error(result.error);
      }
      setPrivacySuccess('Cloud backup data was deleted.');
    } catch (caughtError) {
      setPrivacyFailure(
        caughtError instanceof Error ? caughtError.message : 'Cloud backup data could not be deleted.',
      );
    } finally {
      setPrivacyActionInProgress(null);
    }
  };

  const handleDeleteSensitiveCloudBackupData = async () => {
    if (privacyActionInProgress || !user) return;

    const confirmed = await confirmPrivacyAction(
      'Delete sensitive cloud backup data?',
      'This will delete saved document summaries, saved grocery scans, and AI history previews from your account, then turn off those backup switches. Local data on this device will remain.\n\nThis cannot be undone.',
      'Delete sensitive cloud data',
    );

    if (!confirmed) return;

    setPrivacyActionError(null);
    setPrivacyActionBanner(null);
    setPrivacyActionInProgress('sensitive-cloud');

    try {
      const result = await deleteSensitiveCloudBackupData();
      await reloadCloudSyncSettings();
      if (!result.ok) {
        throw new Error(result.error);
      }
      setPrivacySuccess('Sensitive cloud backup data was deleted.');
    } catch (caughtError) {
      setPrivacyFailure(
        caughtError instanceof Error
          ? caughtError.message
          : 'Sensitive cloud backup data could not be deleted.',
      );
    } finally {
      setPrivacyActionInProgress(null);
    }
  };

  const handleSignOut = async () => {
    setAccountError(null);
    setIsSigningOut(true);

    const result = await signOut();

    setIsSigningOut(false);

    if (!result.ok) {
      setAccountError(result.error ?? 'Could not sign out.');
      return;
    }

    router.replace('/settings');
  };

  const handleToggleExpenseSync = async (enabled: boolean) => {
    setExpenseSyncBanner(null);

    if (enabled && !user) {
      setExpenseSyncBanner('Sign in to enable optional cloud backup.');
      return;
    }

    if (enabled) {
      const confirmed = await confirmExpenseBackup();

      if (!confirmed) return;

      await enableBackup();
      return;
    }

    await disableBackup();
  };

  const handleSyncExpensesNow = async () => {
    setExpenseSyncBanner(null);
    const result = await syncNow();
    if (!result.ok) {
      setExpenseSyncBanner(result.error ?? 'Expenses could not be synced right now.');
    }
  };

  const handleToggleProfileSettingsBackup = async (enabled: boolean) => {
    if (!user || profileSyncBusy) return;
    if (enabled) {
      const confirmed = await confirmProfileSettingsBackup();
      if (!confirmed) return;
    }
    setProfileSyncBusy(true);
    setProfileSyncBanner(null);
    try {
      await setProfileSettingsBackupEnabled(enabled);
      await reloadCloudSyncSettings();
    } catch (error) {
      setProfileSyncBanner({ variant: 'danger', text: error instanceof Error ? error.message : 'Could not update profile backup.' });
    } finally {
      setProfileSyncBusy(false);
    }
  };

  const handleBackupProfileSettings = async () => {
    if (profileSyncBusy) return;
    setProfileSyncBusy(true);
    setProfileSyncBanner(null);
    try {
      const result = await backupProfileSettingsToCloud();
      if (!result.ok) throw new Error(result.error ?? 'Backup failed.');
      await reloadCloudSyncSettings();
      setProfileSyncBanner({ variant: 'success', text: 'Profile and settings were backed up.' });
    } catch (error) {
      setProfileSyncBanner({ variant: 'danger', text: error instanceof Error ? error.message : 'Backup failed.' });
    } finally {
      setProfileSyncBusy(false);
    }
  };

  const handleRestoreProfileSettings = async () => {
    if (profileSyncBusy) return;
    const confirmed = await confirmPrivacyAction(
      'Restore profile and settings?',
      'Saved cloud values will replace the matching profile and settings on this device. Other local data will stay here.',
      'Restore',
    );
    if (!confirmed) return;
    setProfileSyncBusy(true);
    setProfileSyncBanner(null);
    try {
      const result = await restoreProfileSettingsFromCloud();
      if (!result.ok) throw new Error(result.error ?? 'Restore failed.');
      await Promise.all([reload(), reloadAiSettings(), reloadReminderSettings(), reloadCloudSyncSettings()]);
      setProfileSyncBanner(result.warnings?.length
        ? { variant: 'warning', text: `Profile and settings restored. Some reminders need attention: ${result.warnings.join('; ')}` }
        : { variant: 'success', text: 'Profile and settings were restored on this device.' });
    } catch (error) {
      setProfileSyncBanner({ variant: 'danger', text: error instanceof Error ? error.message : 'Restore failed.' });
    } finally {
      setProfileSyncBusy(false);
    }
  };

  const handleRestoreAll = async () => {
    if (!user || restoreAllBusy) return;
    const confirmed = await confirmPrivacyAction(
      'Restore enabled cloud backups?',
      'Cloud copies in enabled categories will be downloaded to this device. Matching local values may be replaced. Categories without a cloud copy stay as they are. Sensitive categories require their backup switches to be on.',
      'Restore enabled backups',
    );
    if (!confirmed) return;
    setRestoreAllBusy(true);
    setRestoreAllBanner(null);
    try {
      const result = await restoreAllEnabledBackups();
      const restored = result.categories.filter((item) => item.status === 'restored');
      const failed = result.categories.filter((item) => item.status === 'failed');
      const skipped = result.categories.filter((item) => item.status === 'skipped');
      await Promise.all([
        reload(), reloadAiSettings(), reloadReminderSettings(), reloadAiHistory(),
        reloadCloudSyncSettings(), refreshExpenseSync(), refreshSavedPhraseSync(), refreshGarbageSync(),
      ]);
      if (result.error) throw new Error(result.error);
      const details = result.categories
        .map((item) => `${item.category}: ${item.status}${item.detail ? ` (${item.detail})` : ''}`)
        .join('; ');
      setRestoreAllBanner({
        variant: failed.length ? 'danger' : restored.length ? 'success' : 'warning',
        text: `${restored.length} restored, ${skipped.length} skipped, ${failed.length} failed. ${details}`,
      });
    } catch (error) {
      setRestoreAllBanner({ variant: 'danger',
        text: error instanceof Error ? error.message : 'Cloud backups could not be restored.' });
    } finally {
      setRestoreAllBusy(false);
    }
  };

  const handleToggleSavedPhraseSync = async (enabled: boolean) => {
    setSavedPhraseSyncBanner(null);

    if (enabled && !user) {
      setSavedPhraseSyncBanner('Sign in to enable optional cloud backup.');
      return;
    }

    if (enabled) {
      const confirmed = await confirmSavedPhraseBackup();

      if (!confirmed) return;

      await enableSavedPhraseBackup();
      return;
    }

    await disableSavedPhraseBackup();
  };

  const handleSyncSavedPhrasesNow = async () => {
    setSavedPhraseSyncBanner(null);
    const result = await syncSavedPhrasesNow();
    if (!result.ok) {
      setSavedPhraseSyncBanner(result.error ?? 'Saved phrases could not be synced right now.');
    }
  };

  const handleToggleGarbageSettingsSync = async (enabled: boolean) => {
    setGarbageSyncBanner(null);

    if (enabled && !user) {
      setGarbageSyncBanner('Sign in to enable optional cloud backup.');
      return;
    }

    if (enabled) {
      const confirmed = await confirmGarbageSettingsBackup();
      if (!confirmed) return;

      await enableGarbageSettingsBackup();
      return;
    }

    await disableGarbageSettingsBackup();
  };

  const handleSyncGarbageSettingsNow = async () => {
    setGarbageSyncBanner(null);
    const result = await syncGarbageSettingsNow();
    if (!result.ok) {
      setGarbageSyncBanner(result.error ?? 'Garbage settings could not be synced right now.');
      return;
    }

    await reloadReminderSettings();
  };

  function confirmProfileSettingsBackup() {
    return new Promise<boolean>((resolve) => {
      const message = 'Profile and settings backup can upload your name, language, beginner mode, prefecture, city, ward, AI preferences, and reminder preferences to your account. Notification IDs stay on this device.';
      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.confirm === 'function') {
        resolve(window.confirm(message));
        return;
      }
      Alert.alert('Enable profile and settings backup?', message, [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Enable', style: 'default', onPress: () => resolve(true) },
      ], { cancelable: true, onDismiss: () => resolve(false) });
    });
  }

  function confirmExpenseBackup() {
    return new Promise<boolean>((resolve) => {
      const message =
        'Expense backup will upload your expense titles, amounts, categories, dates, and notes to your account.';

      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.confirm === 'function') {
        resolve(window.confirm(message));
        return;
      }

      Alert.alert(
        'Enable cloud backup?',
        message,
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => resolve(false),
          },
          {
            text: 'Enable',
            style: 'default',
            onPress: () => resolve(true),
          },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
  }

  function confirmSavedPhraseBackup() {
    return new Promise<boolean>((resolve) => {
      const message =
        'Saved phrase backup will upload your saved Japanese phrases, romaji, meanings, and notes to your account.';

      if (
        Platform.OS === 'web' &&
        typeof window !== 'undefined' &&
        typeof window.confirm === 'function'
      ) {
        resolve(window.confirm(message));
        return;
      }

      Alert.alert(
        'Enable saved phrase backup?',
        message,
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => resolve(false),
          },
          {
            text: 'Enable',
            style: 'default',
            onPress: () => resolve(true),
          },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
  }

  function confirmGarbageSettingsBackup() {
    return new Promise<boolean>((resolve) => {
      const message =
        'Garbage settings backup will upload your selected city/ward, trash categories, and reminder preferences to your account.';

      if (
        Platform.OS === 'web' &&
        typeof window !== 'undefined' &&
        typeof window.confirm === 'function'
      ) {
        resolve(window.confirm(message));
        return;
      }

      Alert.alert(
        'Enable garbage settings backup?',
        message,
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => resolve(false),
          },
          {
            text: 'Enable',
            style: 'default',
            onPress: () => resolve(true),
          },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
  }

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent}>
      <View style={styles.titleBlock}>
        {view !== 'home' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Settings"
            onPress={() => router.replace('/settings')}
            style={({ pressed }) => [styles.backLink, pressed && styles.choicePressed]}>
            <Text style={styles.backLinkText}>‹ Settings</Text>
          </Pressable>
        ) : null}
        <Text accessibilityRole="header" style={styles.screenTitle}>
          {view === 'home' ? 'Settings' : view === 'cloud-sync' ? 'Cloud backup' : view === 'ai' ? 'AI & history' : view === 'notifications' ? 'Notifications' : view === 'privacy' ? 'Privacy & data' : 'Profile & preferences'}
        </Text>
        <Text style={styles.screenSubtitle}>
          {view === 'home'
            ? 'Personalize your daily helper and choose what, if anything, is backed up online.'
            : 'Manage this part of your Japan Daily Buddy experience.'}
        </Text>
      </View>

      {view === 'home' ? <AppCard style={styles.overviewCard}>
        <View style={styles.overviewCopy}>
          <Text style={styles.cardEyebrow}>Overview</Text>
          <Text style={styles.cardTitle}>Local-first controls and optional online backup</Text>
              <Text style={styles.helperText}>
                Data is saved on this device first. Account backup is optional, configuration-dependent,
                and limited to the categories you enable. The garbage helper follows your saved location.
              </Text>
        </View>
        <View style={styles.overviewStatsRow}>
          <SettingsSummaryStat label="Profile" value={storedProfile?.displayName ? 'Saved' : 'Empty'} />
          <SettingsSummaryStat
            label="Reminders"
            value={
              reminderSettings.trashRemindersEnabled ||
              reminderSettings.moveInRemindersEnabled ||
              reminderSettings.emergencyBagReminderEnabled ||
              reminderSettings.weeklyExpenseReviewEnabled
                ? 'On'
                : 'Off'
            }
          />
          <SettingsSummaryStat label="Local data" value="On device" />
        </View>
      </AppCard> : null}

      {view === 'home' ? (
        <AppCard style={styles.settingsCard}>
          <SettingsLinkRow
            title="Profile & preferences"
            description={storedProfile?.displayName ? `Greeting ${storedProfile.displayName}` : 'Add your name and Japan location'}
            value={form.beginnerMode ? 'Beginner' : 'Standard'}
            onPress={() => router.push('/settings/profile')}
          />
          <SettingsLinkRow
            title="Account, cloud & sensitive backup"
            description={user ? user.email ?? 'Signed in' : authAvailable ? 'Guest mode · local first' : 'Unavailable in this build'}
            value={user && cloudSyncSettings.enabled ? 'On' : 'Off'}
            onPress={() => router.push('/settings/cloud-sync')}
          />
          <SettingsLinkRow
            title="AI & history"
            description="Choose mock mode, Gemini confirmation, and local history"
            value={aiSettings.realAiEnabled ? 'Gemini' : 'Mock'}
            onPress={() => router.push('/settings/ai')}
          />
          <SettingsLinkRow
            title="Notifications"
            description="Local reminders for daily-life tasks"
            value={reminderSettings.trashRemindersEnabled || reminderSettings.emergencyBagReminderEnabled || reminderSettings.weeklyExpenseReviewEnabled ? 'On' : 'Off'}
            onPress={() => router.push('/settings/notifications')}
          />
          <SettingsLinkRow
            title="Privacy & data"
            description="Export or remove local and cloud-backed data"
            value="Manage"
            onPress={() => router.push('/settings/privacy')}
          />
          <SettingsLinkRow
            title="About / Beta Notes"
                description="Review the beginner guide and how local data works"
            value="Beta"
            onPress={() => router.push('/onboarding')}
          />
        </AppCard>
      ) : null}

      {view === 'profile' ? <SettingsSection
        title="Onboarding"
        description="Review the first-time intro anytime, or reset it for a fresh start.">
        <AppCard style={styles.settingsCard}>
          <View style={styles.stackBlock}>
            <Text style={styles.cardTitle}>First-time guide</Text>
            <Text style={styles.helperText}>
              Helpful for showing the app to a new user, or if you want to re-read the privacy and
              local data notes.
            </Text>
            <AppButton fullWidth onPress={() => router.push('/onboarding')}>
              View onboarding again
            </AppButton>
            <AppButton
              variant="outline"
              fullWidth
              onPress={async () => {
                await resetOnboarding();
                router.replace('/onboarding');
              }}>
              Reset onboarding
            </AppButton>
          </View>
        </AppCard>
      </SettingsSection> : null}

      {isLoading ? (
        <AppCard style={styles.loadingCard}>
          <ActivityIndicator color={Colors.light.primary} />
          <Text style={styles.helperText}>Loading your local profile…</Text>
        </AppCard>
      ) : null}

      {!isLoading && view !== 'home' ? (
        <>
          {status === 'saved' ? (
            <InfoBanner
              variant="success"
              title="Your info is saved"
              description="The Home greeting will use your saved display name."
            />
          ) : null}

          {status === 'deleted' ? (
            <InfoBanner
              variant="success"
              title="Local data deleted"
              description="Japan Daily Buddy has returned to its first-use defaults."
            />
          ) : null}

          {storageError ? (
            <InfoBanner variant="danger" title="Local storage problem" description={storageError} />
          ) : null}

          {aiStatus ? (
            <InfoBanner variant={aiStatus.variant} title={aiStatus.title} description={aiStatus.description} />
          ) : null}

          {view === 'profile' ? <SettingsSection
            title="Profile and identity"
            description="This helps the app greet you and understand where you live in Japan."
          >
            <AppCard style={styles.formCard}>
              <AppTextInput
                label="Display name"
                value={form.displayName}
                placeholder="How should we greet you?"
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="next"
                error={displayNameError ?? undefined}
                onChangeText={(value) => updateField('displayName', value)}
              />

              <View style={styles.locationRow}>
                <AppTextInput
                  label="Prefecture"
                  value={form.prefecture}
                  placeholder="Example: Tokyo"
                  autoCapitalize="words"
                  returnKeyType="next"
                  containerStyle={styles.locationField}
                  onChangeText={(value) => updateField('prefecture', value)}
                />
                <AppTextInput
                  label="City"
                  value={form.city}
                  placeholder="Example: Shinjuku"
                  autoCapitalize="words"
                  returnKeyType="next"
                  containerStyle={styles.locationField}
                  onChangeText={(value) => updateField('city', value)}
                />
              </View>

              <AppTextInput
                label="Ward"
                value={form.ward}
                placeholder="Optional"
                autoCapitalize="words"
                returnKeyType="done"
                onChangeText={(value) => updateField('ward', value)}
              />
            </AppCard>
          </SettingsSection> : null}

          {view === 'profile' ? <SettingsSection
            title="App Preferences"
            description="Choose how the app speaks to you and how much step-by-step help to show."
          >
            <AppCard style={styles.settingsCard}>
              <View style={styles.stackBlock}>
                <Text style={styles.cardEyebrow}>Language preference</Text>
                <View accessibilityRole="radiogroup" style={styles.choiceList}>
                  {LANGUAGE_OPTIONS.map((option) => {
                    const isSelected = form.languagePreference === option.value;

                    return (
                      <SettingsChoice
                        key={option.value}
                        label={option.label}
                        description={option.description}
                        selected={isSelected}
                        onPress={() => updateField('languagePreference', option.value)}
                      />
                    );
                  })}
                </View>
              </View>

              <View style={styles.switchRow}>
                <View style={styles.switchCopy}>
                  <Text style={styles.cardTitle}>Beginner mode</Text>
                  <Text style={styles.helperText}>
                    Use calmer wording, gentler defaults, and shorter explanations in the helper screens.
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Beginner mode"
                  accessibilityHint="Saves a preference for more step-by-step guidance"
                  value={form.beginnerMode}
                  trackColor={{
                    false: Colors.light.disabled,
                    true: Colors.light.softRed,
                  }}
                  thumbColor={form.beginnerMode ? Colors.light.primary : Colors.light.card}
                  onValueChange={(value) => updateField('beginnerMode', value)}
                />
              </View>
            </AppCard>
          </SettingsSection> : null}

          {view === 'profile' ? <AppButton fullWidth loading={isSaving} onPress={() => void handleSave()}>
            Save my info
          </AppButton> : null}

          {view === 'profile' ? <InfoBanner
            title="Your privacy"
                  description="Your profile and app preferences stay on this device unless you enable their optional cloud backup. They are not sent to Gemini."
          /> : null}

          {view === 'cloud-sync' ? <SettingsSection
            title="Account"
          description={COPY.privacy.cloudOptional}
          >
            <AppCard style={styles.settingsCard}>
              {isLoadingAuth ? (
                <InfoBanner title="Account" description="Loading your current session…" />
              ) : null}
              <InfoBanner
                variant={user ? 'success' : 'info'}
                title={user ? 'Signed in' : 'Using guest mode'}
                description={
                  user
                    ? `Signed in as ${user.email ?? 'your account'}. ${COPY.privacy.cloudOptional}`
                    : `${COPY.privacy.guestMode} ${COPY.privacy.localDefault}`
                }
              />
              {!authAvailable ? (
                <InfoBanner
                  variant="warning"
                  title="Sign-in unavailable in this build"
                  description="Account services are not configured for this build. Guest mode and local data remain available."
                />
              ) : null}
              {user ? (
                <>
                  <AppButton fullWidth variant="outline" onPress={() => router.push('/account')}>
                    View account
                  </AppButton>
                  <AppButton
                    fullWidth
                    variant="danger"
                    loading={isSigningOut}
                    onPress={() => void handleSignOut()}>
                    Sign out
                  </AppButton>
                </>
              ) : (
                <AppButton fullWidth onPress={() => router.push('/auth/sign-in')}>
                  Sign in or create account
                </AppButton>
              )}
              {accountError ? (
                <InfoBanner variant="danger" title="Account problem" description={accountError} />
              ) : null}
              <Text style={styles.helperText}>
                {user
                  ? 'Cloud backup is still optional. Your current data stays local unless you turn it on.'
                  : 'You can keep using the app without logging in.'}
              </Text>
            </AppCard>
          </SettingsSection> : null}

          {view === 'cloud-sync' ? <SettingsSection
            title="Cloud Sync"
            description="Choose which local data to back up to your account. Sync is manual."
          >
            <AppCard style={styles.settingsCard}>
              <Text style={styles.cardTitle}>Restore enabled backups</Text>
              <Text style={styles.helperText}>
                Download cloud copies for the categories you enabled. This action does not upload local data.
              </Text>
              <AppButton fullWidth variant="outline" loading={restoreAllBusy}
                disabled={!user} onPress={() => void handleRestoreAll()}>
                Restore all enabled backups
              </AppButton>
              {restoreAllBanner ? <InfoBanner variant={restoreAllBanner.variant}
                title="Restore results" description={restoreAllBanner.text} /> : null}
            </AppCard>
            <AppCard style={styles.settingsCard}>
              {profileSyncBanner ? (
                <InfoBanner variant={profileSyncBanner.variant} title="Profile and settings backup" description={profileSyncBanner.text} />
              ) : null}
              <View style={styles.switchRow}>
                <View style={styles.switchCopy}>
                  <Text style={styles.cardTitle}>Back up profile and settings</Text>
                  <Text style={styles.helperText}>
                    Includes your name, language, beginner mode, location, AI preferences, and reminder preferences. Notification IDs are excluded.
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Back up profile and settings"
                  value={cloudSyncSettings.syncProfileSettings}
                  disabled={!user || profileSyncBusy || isLoadingCloudSyncSettings}
                  onValueChange={(value) => void handleToggleProfileSettingsBackup(value)}
                />
              </View>
              {!user ? <InfoBanner title="Guest mode" description="Sign in to use optional cloud backup." /> : null}
              {cloudSyncSettings.lastProfileSettingsSyncedAt ? (
                <Text style={styles.helperText}>Last successful backup or restore: {new Date(cloudSyncSettings.lastProfileSettingsSyncedAt).toLocaleString()}</Text>
              ) : null}
              {user && cloudSyncSettings.syncProfileSettings ? (
                <>
                  <AppButton fullWidth loading={profileSyncBusy} onPress={() => void handleBackupProfileSettings()}>
                    Back up now
                  </AppButton>
                  <AppButton fullWidth variant="outline" loading={profileSyncBusy} onPress={() => void handleRestoreProfileSettings()}>
                    Restore from cloud
                  </AppButton>
                </>
              ) : null}
            </AppCard>
            <AppCard style={styles.settingsCard}>
              {expenseSyncBanner ? (
                <InfoBanner variant="warning" title="Cloud sync" description={expenseSyncBanner} />
              ) : null}
              {expenseSyncError ? (
                <InfoBanner variant="danger" title="Cloud sync issue" description={expenseSyncError} />
              ) : null}

              {!user ? (
                <InfoBanner
                  variant="info"
                  title="Guest mode"
                  description="Sign in if you want optional cloud backup."
                />
              ) : (
                <InfoBanner
                  variant={expenseBackupOn ? 'success' : 'warning'}
                  title={expenseBackupOn ? 'Cloud backup on' : 'Cloud backup off'}
                  description={
                    expenseBackupOn
                      ? 'Your expense records can sync to your account.'
                      : 'You can keep using the app locally, or enable cloud backup later.'
                  }
                />
              )}

              <View style={styles.switchRow}>
                <View style={styles.switchCopy}>
                  <Text style={styles.cardTitle}>Sync expenses</Text>
                  <Text style={styles.helperText}>
                    Expenses stay on this device first. Cloud backup is optional.
                  </Text>
                </View>
                {isLoadingExpenseSync ? (
                  <ActivityIndicator color={Colors.light.primary} />
                ) : (
                  <Switch
                    accessibilityLabel="Sync expenses"
                    accessibilityHint="Turns cloud backup for expenses on or off"
                    value={expenseSyncSettings.syncExpenses}
                    trackColor={{
                      false: Colors.light.disabled,
                      true: Colors.light.softRed,
                    }}
                    thumbColor={
                      expenseSyncSettings.syncExpenses ? Colors.light.primary : Colors.light.card
                    }
                    disabled={!user || isSavingExpenseSync}
                    onValueChange={(value) => void handleToggleExpenseSync(value)}
                  />
                )}
              </View>

              <Text style={styles.helperText}>
                {expenseBackupOn
                  ? 'Expenses are saved on this device and can sync when cloud backup is available.'
                  : 'Cloud backup is off. Expenses remain local-only unless you turn it on.'}
              </Text>

              {expenseSyncSettings.lastExpenseSyncedAt ? (
                <Text style={styles.helperText}>
                  Last synced: {new Date(expenseSyncSettings.lastExpenseSyncedAt).toLocaleString()}
                </Text>
              ) : null}

              {expenseBackupOn ? (
                <AppButton
                  variant="primary"
                  fullWidth
                  loading={isSavingExpenseSync}
                  onPress={() => void handleSyncExpensesNow()}>
                  Sync expenses now
                </AppButton>
              ) : null}

              {expenseSyncSettings.syncExpenses ? (
                <AppButton
                  variant="outline"
                  fullWidth
                  loading={isSavingExpenseSync}
                  onPress={() => void handleToggleExpenseSync(false)}>
                  Turn off cloud backup
                </AppButton>
              ) : null}

              {!expenseSyncSettings.syncExpenses && user ? (
                <AppButton
                  fullWidth
                  loading={isSavingExpenseSync}
                  onPress={() => void handleToggleExpenseSync(true)}>
                  Enable cloud backup
                </AppButton>
              ) : null}
            </AppCard>

            <AppCard style={styles.settingsCard}>
              {savedPhraseSyncBanner ? (
                <InfoBanner
                  variant="warning"
                  title="Saved phrase sync"
                  description={savedPhraseSyncBanner}
                />
              ) : null}
              {savedPhraseSyncError ? (
                <InfoBanner
                  variant="danger"
                  title="Saved phrase sync issue"
                  description={savedPhraseSyncError}
                />
              ) : null}

              {!user ? (
                <InfoBanner
                  variant="info"
                  title="Guest mode"
                  description="Sign in if you want optional cloud backup."
                />
              ) : (
                <InfoBanner
                  variant={savedPhraseBackupOn ? 'success' : 'warning'}
                  title={
                    savedPhraseBackupOn ? 'Cloud backup on' : 'Cloud backup off'
                  }
                  description={
                    savedPhraseBackupOn
                      ? 'Saved phrases can sync to your account.'
                      : 'You can keep using the app locally, or enable cloud backup later.'
                  }
                />
              )}

              <View style={styles.switchRow}>
                <View style={styles.switchCopy}>
                  <Text style={styles.cardTitle}>Sync saved phrases</Text>
                  <Text style={styles.helperText}>
                    Saved phrases stay on this device first. Cloud backup is optional.
                  </Text>
                </View>
                {isLoadingSavedPhraseSync ? (
                  <ActivityIndicator color={Colors.light.primary} />
                ) : (
                  <Switch
                    accessibilityLabel="Sync saved phrases"
                    accessibilityHint="Turns cloud backup for saved phrases on or off"
                    value={savedPhraseSyncSettings.syncSavedPhrases}
                    trackColor={{
                      false: Colors.light.disabled,
                      true: Colors.light.softRed,
                    }}
                    thumbColor={
                      savedPhraseSyncSettings.syncSavedPhrases
                        ? Colors.light.primary
                        : Colors.light.card
                    }
                    disabled={!user || isSavingSavedPhraseSync}
                    onValueChange={(value) => void handleToggleSavedPhraseSync(value)}
                  />
                )}
              </View>

              <Text style={styles.helperText}>
                {savedPhraseBackupOn
                  ? 'Saved phrases are stored on this device and can sync when cloud backup is available.'
                  : 'Cloud backup is off. Saved phrases remain local-only unless you turn it on.'}
              </Text>

              {savedPhraseSyncSettings.lastSavedPhraseSyncedAt ? (
                <Text style={styles.helperText}>
                  Last synced:{' '}
                  {new Date(savedPhraseSyncSettings.lastSavedPhraseSyncedAt).toLocaleString()}
                </Text>
              ) : null}

              {savedPhraseBackupOn ? (
                <AppButton
                  variant="primary"
                  fullWidth
                  loading={isSavingSavedPhraseSync}
                  onPress={() => void handleSyncSavedPhrasesNow()}>
                  Sync saved phrases now
                </AppButton>
              ) : null}

              {savedPhraseSyncSettings.syncSavedPhrases ? (
                <AppButton
                  variant="outline"
                  fullWidth
                  loading={isSavingSavedPhraseSync}
                  onPress={() => void handleToggleSavedPhraseSync(false)}>
                  Turn off cloud backup
                </AppButton>
              ) : null}

              {!savedPhraseSyncSettings.syncSavedPhrases && user ? (
                <AppButton
                  fullWidth
                  loading={isSavingSavedPhraseSync}
                  onPress={() => void handleToggleSavedPhraseSync(true)}>
                  Enable cloud backup
                </AppButton>
              ) : null}
            </AppCard>

            <AppCard style={styles.settingsCard}>
              {garbageSyncBanner ? (
                <InfoBanner
                  variant="warning"
                  title="Garbage settings sync"
                  description={garbageSyncBanner}
                />
              ) : null}
              {garbageSyncError ? (
                <InfoBanner
                  variant="danger"
                  title="Garbage settings sync issue"
                  description={garbageSyncError}
                />
              ) : null}

              {!user ? (
                <InfoBanner
                  variant="info"
                  title="Guest mode"
                  description="Sign in if you want optional cloud backup."
                />
              ) : (
                <InfoBanner
                  variant={garbageSettingsBackupOn ? 'success' : 'warning'}
                  title={garbageSettingsBackupOn ? 'Cloud backup on' : 'Cloud backup off'}
                  description={
                    garbageSettingsBackupOn
                      ? 'Your garbage settings can sync to your account.'
                      : 'You can keep using the app locally, or enable cloud backup later.'
                  }
                />
              )}

              <View style={styles.switchRow}>
                <View style={styles.switchCopy}>
                  <Text style={styles.cardTitle}>Sync garbage settings</Text>
                  <Text style={styles.helperText}>
                    Your selected location and reminder preferences stay local first.
                  </Text>
                </View>
                {isLoadingGarbageSync ? (
                  <ActivityIndicator color={Colors.light.primary} />
                ) : (
                  <Switch
                    accessibilityLabel="Sync garbage settings"
                    accessibilityHint="Turns cloud backup for garbage settings on or off"
                    value={garbageSyncSettings.syncGarbageSettings}
                    trackColor={{
                      false: Colors.light.disabled,
                      true: Colors.light.softRed,
                    }}
                    thumbColor={
                      garbageSyncSettings.syncGarbageSettings
                        ? Colors.light.primary
                        : Colors.light.card
                    }
                    disabled={!user || isSavingGarbageSync}
                    onValueChange={(value) => void handleToggleGarbageSettingsSync(value)}
                  />
                )}
              </View>

              <Text style={styles.helperText}>
                {garbageSettingsBackupOn
                  ? 'Garbage settings are saved on this device and can sync when cloud backup is available.'
                  : 'Cloud backup is off. Garbage settings remain local-only unless you turn it on.'}
              </Text>

              {garbageSyncSettings.lastGarbageSettingsSyncedAt ? (
                <Text style={styles.helperText}>
                  Last synced: {new Date(garbageSyncSettings.lastGarbageSettingsSyncedAt).toLocaleString()}
                </Text>
              ) : null}

              {garbageSettingsBackupOn ? (
                <AppButton
                  variant="primary"
                  fullWidth
                  loading={isSavingGarbageSync}
                  onPress={() => void handleSyncGarbageSettingsNow()}>
                  Sync garbage settings now
                </AppButton>
              ) : null}

              {garbageSyncSettings.syncGarbageSettings ? (
                <AppButton
                  variant="outline"
                  fullWidth
                  loading={isSavingGarbageSync}
                  onPress={() => void handleToggleGarbageSettingsSync(false)}>
                  Turn off cloud backup
                </AppButton>
              ) : null}

              {!garbageSyncSettings.syncGarbageSettings && user ? (
                <AppButton
                  fullWidth
                  loading={isSavingGarbageSync}
                  onPress={() => void handleToggleGarbageSettingsSync(true)}>
                  Enable cloud backup
                </AppButton>
              ) : null}
            </AppCard>

            <AppCard style={styles.settingsCard}>
              <View style={styles.stackBlock}>
                <Text style={styles.cardEyebrow}>Sensitive backup</Text>
                <Text style={styles.cardTitle}>{sensitiveBackupStatusLabel}</Text>
                <Text style={styles.helperText}>
                  Sensitive backup is off by default. When enabled, saved document explanations,
                  grocery label explanations, and AI result previews may be uploaded to your account.
                </Text>
              </View>

              {!user ? (
                <InfoBanner
                  variant="info"
                  title="Guest mode"
                  description="Sign in to enable sensitive backup."
                />
              ) : !cloudSyncSettings.enabled ? (
                <InfoBanner
                  variant="warning"
                  title="Cloud backup off"
                  description="Turn on cloud backup before enabling sensitive backup."
                />
              ) : (
                <InfoBanner
                  variant={cloudSyncSettings.syncSensitiveData ? 'success' : 'warning'}
                  title={cloudSyncSettings.syncSensitiveData ? 'Sensitive backup enabled' : 'Sensitive backup off'}
                  description={
                    cloudSyncSettings.syncSensitiveData
                      ? 'Sensitive backup is allowed. Each sensitive category still has its own sync switch.'
                      : 'Sensitive data remains local-only unless you turn this on.'
                  }
                />
              )}

              <View style={styles.switchRow}>
                <View style={styles.switchCopy}>
                  <Text style={styles.cardTitle}>Allow sensitive data backup</Text>
                  <Text style={styles.helperText}>
                    Sensitive backup is off by default. When enabled, saved document explanations,
                    grocery label explanations, and AI result previews may be uploaded to your account.
                  </Text>
                </View>
                {isLoadingCloudSyncSettings ? (
                  <ActivityIndicator color={Colors.light.primary} />
                ) : (
                  <Switch
                    accessibilityLabel="Allow sensitive data backup"
                    accessibilityHint="Turns sensitive data backup on or off"
                    value={cloudSyncSettings.syncSensitiveData}
                    trackColor={{
                      false: Colors.light.disabled,
                      true: Colors.light.softRed,
                    }}
                    thumbColor={
                      cloudSyncSettings.syncSensitiveData ? Colors.light.primary : Colors.light.card
                    }
                    disabled={!user || !cloudSyncSettings.enabled || isSavingSensitiveBackup}
                    onValueChange={(value) => void handleSensitiveBackupToggle(value)}
                  />
                )}
              </View>

              <Text style={styles.helperText}>
                {sensitiveBackupStatus === 'local-only'
                  ? 'Local only. Sensitive items stay on this device.'
                  : sensitiveBackupStatus === 'cloud-off'
                    ? 'Cloud backup off. Sensitive backup cannot be enabled yet.'
                    : sensitiveBackupStatus === 'on'
                      ? 'Sensitive backup enabled.'
                      : 'Sensitive backup off. Sensitive items remain local-only.'}
              </Text>

              {cloudSyncSettings.syncSensitiveData ? (
                <AppButton
                  variant="outline"
                  fullWidth
                  loading={isSavingSensitiveBackup}
                  onPress={() => void handleDisableSensitiveBackup()}>
                  Turn off sensitive backup
                </AppButton>
              ) : null}
            </AppCard>

            <AppCard style={styles.settingsCard}>
              <View style={styles.stackBlock}>
                <Text style={styles.cardEyebrow}>Document summaries</Text>
                <Text style={styles.cardTitle}>
                  {cloudSyncSettings.syncDocumentSummaries
                    ? 'Document summary sync on'
                    : canEnableDocumentSummarySync
                      ? 'Document summary sync off'
                      : !user
                        ? 'Local only'
                        : !cloudSyncSettings.enabled
                          ? 'Cloud backup off'
                          : 'Sensitive backup off'}
                </Text>
                <Text style={styles.helperText}>
                  Saved document summaries stay local unless cloud backup and sensitive backup are both enabled.
                </Text>
              </View>

              {!user ? (
                <InfoBanner
                  variant="info"
                  title="Guest mode"
                  description="Sign in to enable document summary sync."
                />
              ) : !cloudSyncSettings.enabled ? (
                <InfoBanner
                  variant="warning"
                  title="Cloud backup off"
                  description="Turn on cloud backup before syncing saved document summaries."
                />
              ) : !cloudSyncSettings.syncSensitiveData ? (
                <InfoBanner
                  variant="warning"
                  title="Sensitive backup off"
                  description="Enable sensitive backup before syncing saved document summaries."
                />
              ) : (
                <InfoBanner
                  variant={cloudSyncSettings.syncDocumentSummaries ? 'success' : 'warning'}
                  title={
                    cloudSyncSettings.syncDocumentSummaries
                      ? 'Document summary sync enabled'
                      : 'Document summary sync off'
                  }
                  description={
                    cloudSyncSettings.syncDocumentSummaries
                      ? 'Saved document summaries can sync to your Supabase account.'
                      : 'Saved document summaries are still local-only until you turn this on.'
                  }
                />
              )}

              <View style={styles.switchRow}>
                <View style={styles.switchCopy}>
                  <Text style={styles.cardTitle}>Sync document summaries</Text>
                  <Text style={styles.helperText}>
                    Document summary backup is optional and requires cloud backup plus sensitive backup first.
                  </Text>
                </View>
                {isLoadingCloudSyncSettings ? (
                  <ActivityIndicator color={Colors.light.primary} />
                ) : (
                  <Switch
                    accessibilityLabel="Sync document summaries"
                    accessibilityHint="Turns cloud backup for saved document summaries on or off"
                    value={cloudSyncSettings.syncDocumentSummaries}
                    trackColor={{
                      false: Colors.light.disabled,
                      true: Colors.light.softRed,
                    }}
                    thumbColor={
                      cloudSyncSettings.syncDocumentSummaries
                        ? Colors.light.primary
                        : Colors.light.card
                    }
                    disabled={
                      !canEnableDocumentSummarySync ||
                      isSavingDocumentSummarySync ||
                      isSavingCloudSyncSettings
                    }
                    onValueChange={(value) => void handleDocumentSummarySyncToggle(value)}
                  />
                )}
              </View>

              <Text style={styles.helperText}>
                {cloudSyncSettings.syncDocumentSummaries
                  ? 'Document summaries can sync now. Full raw text and images are not included.'
                  : !user
                    ? 'Local only. Sign in to back up saved document summaries.'
                    : !cloudSyncSettings.enabled
                      ? 'Cloud backup off. Document summaries stay local-only.'
                      : !cloudSyncSettings.syncSensitiveData
                        ? 'Sensitive backup off. Document summaries stay local-only.'
                        : 'Document summaries remain local-only until you enable sync.'}
              </Text>

              {lastDocumentSummarySyncedAt ? (
                <Text style={styles.helperText}>
                  Last synced: {new Date(lastDocumentSummarySyncedAt).toLocaleString()}
                </Text>
              ) : null}

              {cloudSyncSettings.syncDocumentSummaries ? (
                <AppButton
                  variant="primary"
                  fullWidth
                  loading={isSavingDocumentSummarySync}
                  onPress={() => void handleSyncDocumentSummariesNow()}>
                  Sync document summaries now
                </AppButton>
              ) : null}

              {cloudSyncSettings.syncDocumentSummaries ? (
                <AppButton
                  variant="outline"
                  fullWidth
                  loading={isSavingDocumentSummarySync}
                  onPress={() => void handleDocumentSummarySyncToggle(false)}>
                  Turn off document summary sync
                </AppButton>
              ) : null}
            </AppCard>

            <AppCard style={styles.settingsCard}>
              <View style={styles.stackBlock}>
                <Text style={styles.cardEyebrow}>Grocery scans</Text>
                <Text style={styles.cardTitle}>{grocerySyncStatusLabel}</Text>
                <Text style={styles.helperText}>
                  Grocery scan backup is optional and requires cloud backup plus sensitive backup first.
                </Text>
              </View>

              {!user ? (
                <InfoBanner
                  variant="info"
                  title="Guest mode"
                  description="Sign in to enable grocery scan sync."
                />
              ) : !cloudSyncSettings.enabled ? (
                <InfoBanner
                  variant="warning"
                  title="Cloud backup off"
                  description="Turn on cloud backup before syncing saved grocery scans."
                />
              ) : !cloudSyncSettings.syncSensitiveData ? (
                <InfoBanner
                  variant="warning"
                  title="Sensitive backup off"
                  description="Enable sensitive backup before syncing saved grocery scans."
                />
              ) : (
                <InfoBanner
                  variant={cloudSyncSettings.syncGroceryScans ? 'success' : 'warning'}
                  title={
                    cloudSyncSettings.syncGroceryScans ? 'Grocery scan sync enabled' : 'Grocery scan sync off'
                  }
                  description={
                    cloudSyncSettings.syncGroceryScans
                      ? 'Saved grocery scans can sync to your Supabase account.'
                      : 'Saved grocery scans are still local-only until you turn this on.'
                  }
                />
              )}

              <View style={styles.switchRow}>
                <View style={styles.switchCopy}>
                  <Text style={styles.cardTitle}>Sync grocery scans</Text>
                  <Text style={styles.helperText}>
                    Grocery scan backup is optional and requires cloud backup plus sensitive backup first.
                  </Text>
                </View>
                {isLoadingCloudSyncSettings ? (
                  <ActivityIndicator color={Colors.light.primary} />
                ) : (
                  <Switch
                    accessibilityLabel="Sync grocery scans"
                    accessibilityHint="Turns cloud backup for saved grocery scans on or off"
                    value={cloudSyncSettings.syncGroceryScans}
                    trackColor={{
                      false: Colors.light.disabled,
                      true: Colors.light.softRed,
                    }}
                    thumbColor={
                      cloudSyncSettings.syncGroceryScans ? Colors.light.primary : Colors.light.card
                    }
                    disabled={
                      !canEnableGroceryScanSync || isSavingGrocerySync || isSavingCloudSyncSettings
                    }
                    onValueChange={(value) => void handleGroceryScanSyncToggle(value)}
                  />
                )}
              </View>

              <Text style={styles.helperText}>
                {cloudSyncSettings.syncGroceryScans
                  ? 'Grocery scan backup is enabled. Saved scans remain on this device and can sync when you choose Sync now.'
                  : !user
                    ? 'Local only. Sign in to back up saved grocery scans.'
                    : !cloudSyncSettings.enabled
                      ? 'Cloud backup off. Grocery scans stay local-only.'
                      : !cloudSyncSettings.syncSensitiveData
                        ? 'Sensitive backup off. Grocery scans stay local-only.'
                        : 'Grocery scans remain local-only until you enable sync.'}
              </Text>

              {lastGroceryScanSyncedAt ? (
                <Text style={styles.helperText}>
                  Last synced: {new Date(lastGroceryScanSyncedAt).toLocaleString()}
                </Text>
              ) : null}

              {cloudSyncSettings.syncGroceryScans ? (
                <AppButton
                  variant="primary"
                  fullWidth
                  loading={isSavingGrocerySync}
                  onPress={() => void handleSyncGroceryScansNow()}>
                  Sync grocery scans now
                </AppButton>
              ) : null}

              {cloudSyncSettings.syncGroceryScans ? (
                <AppButton
                  variant="outline"
                  fullWidth
                  loading={isSavingGrocerySync}
                  onPress={() => void handleGroceryScanSyncToggle(false)}>
                  Turn off grocery scan sync
                </AppButton>
              ) : null}

              {!cloudSyncSettings.syncGroceryScans && user ? (
                <AppButton
                  fullWidth
                  loading={isSavingGrocerySync}
                  onPress={() => void handleGroceryScanSyncToggle(true)}>
                  Enable grocery scan sync
                </AppButton>
              ) : null}
            </AppCard>
          </SettingsSection> : null}

          <Modal
            animationType="fade"
            transparent
            visible={isSensitiveBackupModalVisible}
            onRequestClose={handleCloseSensitiveBackupModal}>
            <View style={styles.modalBackdrop}>
              <Pressable style={styles.modalScrim} onPress={handleCloseSensitiveBackupModal} />
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>Enable sensitive backup?</Text>
                <Text style={styles.modalBody}>
                  Sensitive backup may upload saved document explanations, grocery label explanations, and AI result previews to your account. Do not enable this if you want these items to stay only on this device.
                </Text>
                <View style={styles.modalActions}>
                  <AppButton
                    variant="primary"
                    fullWidth
                    loading={isSavingSensitiveBackup}
                    onPress={() => void handleEnableSensitiveBackup()}>
                    Enable sensitive backup
                  </AppButton>
                  <AppButton
                    variant="outline"
                    fullWidth
                    disabled={isSavingSensitiveBackup}
                    onPress={handleCloseSensitiveBackupModal}>
                    Keep local only
                  </AppButton>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            animationType="fade"
            transparent
            visible={isDocumentSummaryModalVisible}
            onRequestClose={handleCloseDocumentSummaryModal}>
            <View style={styles.modalBackdrop}>
              <Pressable style={styles.modalScrim} onPress={handleCloseDocumentSummaryModal} />
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>Enable document summary sync?</Text>
                <Text style={styles.modalBody}>
                  Document summary backup will upload saved document explanations and short input previews to your account. Full images and raw document text are not synced.
                </Text>
                <View style={styles.modalActions}>
                  <AppButton
                    variant="primary"
                    fullWidth
                    loading={isSavingDocumentSummarySync}
                    onPress={() => void handleEnableDocumentSummarySync()}>
                    Enable document summary sync
                  </AppButton>
                  <AppButton
                    variant="outline"
                    fullWidth
                    disabled={isSavingDocumentSummarySync}
                    onPress={handleCloseDocumentSummaryModal}>
                    Keep local only
                  </AppButton>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            animationType="fade"
            transparent
            visible={isGrocerySyncModalVisible}
            onRequestClose={handleCloseGroceryScanModal}>
            <View style={styles.modalBackdrop}>
              <Pressable style={styles.modalScrim} onPress={handleCloseGroceryScanModal} />
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>Enable grocery scan sync?</Text>
                <Text style={styles.modalBody}>
                  Grocery scan backup will upload saved grocery label explanations and short input previews to your account. Full images and raw label text are not synced.
                </Text>
                <View style={styles.modalActions}>
                  <AppButton
                    variant="primary"
                    fullWidth
                    loading={isSavingGrocerySync}
                    onPress={() => void handleEnableGroceryScanSync()}>
                    Enable grocery scan sync
                  </AppButton>
                  <AppButton
                    variant="outline"
                    fullWidth
                    disabled={isSavingGrocerySync}
                    onPress={handleCloseGroceryScanModal}>
                    Keep local only
                  </AppButton>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            animationType="fade"
            transparent
            visible={isAiHistorySyncModalVisible}
            onRequestClose={handleCloseAiHistorySyncModal}>
            <View style={styles.modalBackdrop}>
              <Pressable style={styles.modalScrim} onPress={handleCloseAiHistorySyncModal} />
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>Enable AI history preview sync?</Text>
                <Text style={styles.modalBody}>
                  AI history backup will upload short previews of your AI activity to your account. Full document text, grocery label text, images, and prompts are not synced.
                </Text>
                <View style={styles.modalActions}>
                  <AppButton
                    variant="primary"
                    fullWidth
                    loading={isSavingAiHistorySync}
                    onPress={() => void handleEnableAiHistorySync()}>
                    Enable AI history preview sync
                  </AppButton>
                  <AppButton
                    variant="outline"
                    fullWidth
                    disabled={isSavingAiHistorySync}
                    onPress={handleCloseAiHistorySyncModal}>
                    Keep local only
                  </AppButton>
                </View>
              </View>
            </View>
          </Modal>

          {view === 'ai' ? <SettingsSection
            title="AI & Privacy"
            description="Mock mode creates local sample results. Gemini sends text or images to an online AI service when you choose a Gemini action."
          >
            <AppCard style={styles.settingsCard}>
              <View style={styles.stackBlock}>
                <Text style={styles.cardEyebrow}>Current mode</Text>
                <Text style={styles.cardTitle}>
                  {aiSettings.realAiEnabled ? 'Gemini AI enabled' : 'Mock mode only'}
                </Text>
                <Text style={styles.helperText}>
                  {aiSettings.realAiEnabled
                    ? aiSettings.requireConfirmationBeforeSending
                      ? 'Gemini text and image requests require confirmation before they are sent online.'
                      : 'Gemini text and image requests are sent online when you tap a Gemini action, without a separate confirmation.'
                    : 'Mock mode keeps results on your device.'}
                </Text>
              </View>

              {!geminiBackendAvailable ? (
                <InfoBanner variant="warning" title="Gemini AI is not available" description={COPY.ai.unavailable} />
              ) : null}

              <InfoBanner
                title="Gemini uses online processing"
                description={`${COPY.privacy.textOnline} ${COPY.privacy.imageOnline} ${aiSettings.requireConfirmationBeforeSending ? 'The app asks before each request.' : 'Your current setting does not show a separate confirmation.'}`}
              />

              <View style={styles.aiHistoryStatsRow}>
                <View style={styles.aiHistoryStat}>
                  <Text style={styles.cardEyebrow}>Text used today</Text>
                  <Text style={styles.cardTitle}>{usageState.textRequestsUsed}</Text>
                </View>
                <View style={styles.aiHistoryStat}>
                  <Text style={styles.cardEyebrow}>Image used today</Text>
                  <Text style={styles.cardTitle}>{usageState.imageRequestsUsed}</Text>
                </View>
                <View style={styles.aiHistoryStat}>
                  <Text style={styles.cardEyebrow}>Text left</Text>
                  <Text style={styles.cardTitle}>{getRemainingTextRequests()}</Text>
                </View>
                <View style={styles.aiHistoryStat}>
                  <Text style={styles.cardEyebrow}>Image left</Text>
                  <Text style={styles.cardTitle}>{getRemainingImageRequests()}</Text>
                </View>
              </View>
              <Text style={styles.helperText}>
                These limits help keep Gemini AI available during testing.
              </Text>

              <View style={styles.switchRow}>
                <View style={styles.switchCopy}>
                  <Text style={styles.cardTitle}>Allow Gemini AI features</Text>
                  <Text style={styles.helperText}>
                    {COPY.privacy.mockMode} Gemini AI is optional and uses online processing only when you choose a Gemini action.
                  </Text>
                </View>
                {isLoadingAiSettings ? (
                  <ActivityIndicator color={Colors.light.primary} />
                ) : (
                  <Switch
                    accessibilityLabel="Allow Gemini AI features"
                    accessibilityHint="Turns on optional Gemini text and image analysis"
                    value={aiSettings.realAiEnabled}
                    trackColor={{
                      false: Colors.light.disabled,
                      true: Colors.light.softRed,
                    }}
                    thumbColor={aiSettings.realAiEnabled ? Colors.light.primary : Colors.light.card}
                    onValueChange={(value) => void handleToggleRealAi(value)}
                    disabled={isSavingAiSettings}
                  />
                )}
              </View>

              <View style={styles.switchRow}>
                <View style={styles.switchCopy}>
                  <Text style={styles.cardTitle}>Ask before sending to Gemini</Text>
                  <Text style={styles.helperText}>
                    Keep this on to approve each text or image request before Gemini receives it.
                  </Text>
                </View>
                {isLoadingAiSettings ? (
                  <ActivityIndicator color={Colors.light.primary} />
                ) : (
                  <Switch
                    accessibilityLabel="Ask before sending to Gemini"
                    accessibilityHint="Controls whether Gemini asks before sending text or an image online"
                    value={aiSettings.requireConfirmationBeforeSending}
                    trackColor={{
                      false: Colors.light.disabled,
                      true: Colors.light.softRed,
                    }}
                    thumbColor={
                      aiSettings.requireConfirmationBeforeSending
                        ? Colors.light.primary
                        : Colors.light.card
                    }
                    onValueChange={async (value) => {
                      const nextSettings = {
                        ...aiSettings,
                        requireConfirmationBeforeSending: value,
                        updatedAt: new Date().toISOString(),
                      };

                      await saveAiSettings(nextSettings);
                    }}
                    disabled={isSavingAiSettings}
                  />
                )}
              </View>

              <Text style={styles.helperText}>
                {COPY.privacy.mockMode} {COPY.privacy.imageOnline}{' '}
                {aiSettings.requireConfirmationBeforeSending
                  ? 'The app asks before sending.'
                  : 'Tapping a Gemini image action sends it without a separate confirmation.'}
              </Text>

              {aiStorageError ? (
                <InfoBanner
                  variant="warning"
                  title="AI setting issue"
                  description={aiStorageError}
                />
              ) : null}
              {aiUsageError ? (
                <InfoBanner variant="warning" title="AI usage issue" description={aiUsageError} />
              ) : null}
            </AppCard>
          </SettingsSection> : null}

          {view === 'ai' ? <SettingsSection
            title="AI history"
            description="Review your local AI/helper usage log and optionally back up preview-only history."
          >
            <AppCard style={styles.settingsCard}>
              {aiHistorySyncBanner ? (
                <InfoBanner variant="warning" title="AI history sync" description={aiHistorySyncBanner} />
              ) : null}

              {!user ? (
                <InfoBanner
                  variant="info"
                  title="Guest mode"
                  description="Sign in if you want AI history preview sync."
                />
              ) : !cloudSyncSettings.enabled ? (
                <InfoBanner
                  variant="warning"
                  title="Cloud backup off"
                  description="Turn on cloud backup before syncing AI history previews."
                />
              ) : !cloudSyncSettings.syncSensitiveData ? (
                <InfoBanner
                  variant="warning"
                  title="Sensitive backup off"
                  description="Enable sensitive backup before syncing AI history previews."
                />
              ) : (
                <InfoBanner
                  variant={cloudSyncSettings.syncAiHistoryPreviews ? 'success' : 'warning'}
                  title={
                    cloudSyncSettings.syncAiHistoryPreviews
                      ? 'Sensitive backup on'
                      : 'Sensitive backup off'
                  }
                  description={
                    cloudSyncSettings.syncAiHistoryPreviews
                      ? 'AI history previews can sync to your account.'
                      : 'AI history previews stay local-only until you enable sync.'
                  }
                />
              )}

              <View style={styles.switchRow}>
                <View style={styles.switchCopy}>
                  <Text style={styles.cardTitle}>Sync AI history previews</Text>
                  <Text style={styles.helperText}>
                    AI history preview backup is optional and requires cloud backup plus sensitive backup first.
                  </Text>
                </View>
                {isLoadingCloudSyncSettings ? (
                  <ActivityIndicator color={Colors.light.primary} />
                ) : (
                  <Switch
                    accessibilityLabel="Sync AI history previews"
                    accessibilityHint="Turns cloud backup for AI history previews on or off"
                    value={cloudSyncSettings.syncAiHistoryPreviews}
                    trackColor={{
                      false: Colors.light.disabled,
                      true: Colors.light.softRed,
                    }}
                    thumbColor={
                      cloudSyncSettings.syncAiHistoryPreviews
                        ? Colors.light.primary
                        : Colors.light.card
                    }
                    disabled={
                      !canEnableAiHistorySync || isSavingAiHistorySync || isSavingCloudSyncSettings
                    }
                    onValueChange={(value) => void handleAiHistorySyncToggle(value)}
                  />
                )}
              </View>

              <Text style={styles.helperText}>
                {cloudSyncSettings.syncAiHistoryPreviews
                  ? 'AI history preview backup is enabled. Local previews can sync when you choose Sync now.'
                  : !user
                    ? 'Local only. Sign in to back up AI history previews.'
                    : !cloudSyncSettings.enabled
                      ? 'Cloud backup off. AI history stays local-only.'
                      : !cloudSyncSettings.syncSensitiveData
                        ? 'Sensitive backup off. AI history stays local-only.'
                        : 'AI history remains local-only until you enable sync.'}
              </Text>

              {lastAiHistoryPreviewSyncedAt ? (
                <Text style={styles.helperText}>
                  Last synced: {new Date(lastAiHistoryPreviewSyncedAt).toLocaleString()}
                </Text>
              ) : null}

              {cloudSyncSettings.syncAiHistoryPreviews ? (
                <AppButton
                  variant="primary"
                  fullWidth
                  loading={isSavingAiHistorySync}
                  onPress={() => void handleSyncAiHistoryPreviewsNow()}>
                  Sync AI history previews now
                </AppButton>
              ) : null}

              {cloudSyncSettings.syncAiHistoryPreviews ? (
                <AppButton
                  variant="outline"
                  fullWidth
                  loading={isSavingAiHistorySync}
                  onPress={() => void handleAiHistorySyncToggle(false)}>
                  Turn off AI history preview sync
                </AppButton>
              ) : null}

              {!cloudSyncSettings.syncAiHistoryPreviews && user ? (
                <AppButton
                  fullWidth
                  loading={isSavingAiHistorySync}
                  onPress={() => void handleAiHistorySyncToggle(true)}>
                  Enable AI history preview sync
                </AppButton>
              ) : null}
            </AppCard>

            <AppCard style={styles.settingsCard}>
              <InfoBanner
                title="Stored locally first"
                description="AI history is stored on this device first. Optional sensitive backup includes previews only; full images and private access details are not stored."
              />
              <Text style={styles.helperText}>
                You can view recent helper results from Document, Grocery, Conversation, Clinic, and Work here.
              </Text>
              <View style={styles.aiHistoryStatsRow}>
                <View style={styles.aiHistoryStat}>
                  <Text style={styles.cardEyebrow}>History items</Text>
                  <Text style={styles.cardTitle}>{aiHistory.length}</Text>
                </View>
                <View style={styles.aiHistoryStat}>
                  <Text style={styles.cardEyebrow}>Loaded</Text>
                  <Text style={styles.cardTitle}>{isLoadingAiHistory ? 'Yes' : 'Ready'}</Text>
                </View>
              </View>
              {aiHistoryError ? (
                <InfoBanner variant="warning" title="AI history issue" description={aiHistoryError} />
              ) : null}
              <AppButton
                variant="outline"
                fullWidth
                onPress={() => void clearAiHistory()}
                loading={isSavingAiHistory}
                disabled={!aiHistory.length}>
                {isSavingAiHistory ? 'Clearing…' : 'Clear AI history'}
              </AppButton>
            </AppCard>
          </SettingsSection> : null}

          {view === 'notifications' ? <SettingsSection
            title="Notifications"
            description="Optional local notifications for daily-life reminders on this device."
          >
            {reminderStatus ? (
              <InfoBanner
                variant={reminderStatus.variant}
                title={reminderStatus.title}
                description={reminderStatus.description}
              />
            ) : null}

            {reminderStorageError ? (
              <InfoBanner
                variant="warning"
                title="Reminder settings issue"
                description={reminderStorageError}
              />
            ) : null}

            <InfoBanner
              title="Permission timing"
              description="The app only asks for notification permission when you turn a reminder on."
            />

            {isLoadingReminderSettings ? (
              <AppCard style={styles.loadingCard}>
                <ActivityIndicator color={Colors.light.primary} />
                <Text style={styles.helperText}>Loading reminder preferences…</Text>
              </AppCard>
            ) : (
              <View style={styles.reminderList}>
                {REMINDER_OPTIONS.map((option) => {
                  const isReminderEnabled = getReminderEnabled(reminderSettings, option.type);
                  const isBusy =
                    activeReminderType === option.type ||
                    (isSavingReminderSettings && activeReminderType === option.type);
                  const isUnavailable = option.disabled === true;

                  return (
                    <AppCard key={option.type} style={styles.reminderCard}>
                      <View style={styles.switchCopy}>
                        <Text style={styles.cardTitle}>{option.label}</Text>
                        <Text style={styles.helperText}>{option.description}</Text>
                        <Text style={styles.reminderMeta}>
                          {option.scheduleDescription(reminderSettings)}
                        </Text>
                        <Text style={styles.reminderMeta}>
                          {isUnavailable
                            ? 'Coming after this module has due-date data.'
                            : isReminderEnabled
                            ? 'Enabled locally on this device.'
                            : 'Off. No notification is scheduled.'}
                        </Text>
                      </View>
                      {isBusy ? (
                        <ActivityIndicator color={Colors.light.primary} />
                      ) : (
                        <Switch
                          accessibilityLabel={option.label}
                          accessibilityHint="Turns this local reminder on or off"
                          value={isReminderEnabled}
                          trackColor={{
                            false: Colors.light.disabled,
                            true: Colors.light.softRed,
                          }}
                          thumbColor={isReminderEnabled ? Colors.light.primary : Colors.light.card}
                          disabled={isUnavailable}
                          onValueChange={(value) => void handleToggleReminder(option.type, value)}
                        />
                      )}
                    </AppCard>
                  );
                })}
                {__DEV__ ? (
                  <AppCard style={styles.testReminderCard}>
                    <View style={styles.switchCopy}>
                      <Text style={styles.cardTitle}>Development test notification</Text>
                      <Text style={styles.helperText}>
                        Testing only. This schedules one local notification in about 5 seconds.
                      </Text>
                    </View>
                    <AppButton
                      variant="outline"
                      loading={isSendingTestNotification}
                      onPress={() => void handleSendTestNotification()}
                      accessibilityHint="Schedules one local test notification for development">
                      Send test notification
                    </AppButton>
                  </AppCard>
                ) : null}
              </View>
            )}
          </SettingsSection> : null}

          {view === 'privacy' ? <SettingsSection
            title="Privacy & Data"
            description="Export what is stored locally or remove device and cloud data in smaller, safer pieces."
          >
            {privacyActionBanner ? (
              <InfoBanner variant="success" title="Privacy action complete" description={privacyActionBanner} />
            ) : null}
            {privacyActionError ? (
              <InfoBanner variant="danger" title="Privacy action issue" description={privacyActionError} />
            ) : null}

            <AppCard style={styles.settingsCard}>
              <View style={styles.stackBlock}>
                <View style={styles.deleteIntro}>
                  <Text style={styles.cardTitle}>Export local data</Text>
                  <Text style={styles.helperText}>
                    Download a copy of your local settings and saved records. Images and original uploads are not included.
                  </Text>
                </View>
                <AppButton
                  fullWidth
                  loading={privacyActionInProgress === 'export'}
                  onPress={() => void handleExportLocalData()}>
                  Export local data
                </AppButton>
                <Text style={styles.helperText}>Export version {PRIVACY_EXPORT_VERSION}.</Text>
              </View>
            </AppCard>

            <AppCard style={styles.settingsCard}>
              <View style={styles.stackBlock}>
                <View style={styles.deleteIntro}>
                  <Text style={styles.cardTitle}>Delete local data</Text>
                  <Text style={styles.helperText}>
                    Remove selected records from this device, or reset all app data and sign out here. Cloud backups stay untouched until deleted separately.
                  </Text>
                </View>
                <AppButton
                  variant="danger"
                  fullWidth
                  loading={privacyActionInProgress === 'aiHistory'}
                  onPress={() => void handleDeleteLocalDataCategory('aiHistory', 'AI history', 'AI history was deleted from this device.')}>
                  Delete AI history
                </AppButton>
                <AppButton
                  variant="danger"
                  fullWidth
                  loading={privacyActionInProgress === 'savedDocumentSummaries'}
                  onPress={() =>
                    void handleDeleteLocalDataCategory(
                      'savedDocumentSummaries',
                      'saved document summaries',
                      'Saved document summaries were deleted from this device.',
                    )
                  }>
                  Delete saved document summaries
                </AppButton>
                <AppButton
                  variant="danger"
                  fullWidth
                  loading={privacyActionInProgress === 'savedGroceryScans'}
                  onPress={() =>
                    void handleDeleteLocalDataCategory(
                      'savedGroceryScans',
                      'saved grocery scans',
                      'Saved grocery scans were deleted from this device.',
                    )
                  }>
                  Delete saved grocery scans
                </AppButton>
                <AppButton
                  variant="danger"
                  fullWidth
                  loading={privacyActionInProgress === 'savedPhrases'}
                  onPress={() =>
                    void handleDeleteLocalDataCategory(
                      'savedPhrases',
                      'saved phrases',
                      'Saved phrases were deleted from this device.',
                    )
                  }>
                  Delete saved phrases
                </AppButton>
                <AppButton
                  variant="danger"
                  fullWidth
                  loading={privacyActionInProgress === 'expenses'}
                  onPress={() =>
                    void handleDeleteLocalDataCategory(
                      'expenses',
                      'expenses',
                      'Expenses were deleted from this device.',
                    )
                  }>
                  Delete expenses
                </AppButton>
                <AppButton
                  variant="danger"
                  fullWidth
                  loading={privacyActionInProgress === 'all-local'}
                  onPress={() => void handleDeleteAllLocalData()}>
                  Delete all local app data
                </AppButton>
              </View>
            </AppCard>

            {user ? (
              <>
                <AppCard style={styles.settingsCard}>
                  <View style={styles.stackBlock}>
                    <View style={styles.deleteIntro}>
                      <Text style={styles.cardTitle}>Delete cloud backup data</Text>
                      <Text style={styles.helperText}>
                        Remove backed-up expenses, phrases, garbage settings, profile, and preferences from your account. Their backup switches will turn off; local data remains.
                      </Text>
                    </View>
                    <AppButton
                      variant="danger"
                      fullWidth
                      loading={privacyActionInProgress === 'cloud-backup'}
                      onPress={() => void handleDeleteCloudBackupData()}>
                      Delete cloud backup data
                    </AppButton>
                  </View>
                </AppCard>

                <AppCard style={styles.settingsCard}>
                  <View style={styles.stackBlock}>
                    <View style={styles.deleteIntro}>
                      <Text style={styles.cardTitle}>Delete sensitive cloud data</Text>
                      <Text style={styles.helperText}>
                        Remove saved document summaries, saved grocery scans, and AI history previews from your account.
                      </Text>
                    </View>
                    <AppButton
                      variant="danger"
                      fullWidth
                      loading={privacyActionInProgress === 'sensitive-cloud'}
                      onPress={() => void handleDeleteSensitiveCloudBackupData()}>
                      Delete sensitive cloud backup data
                    </AppButton>
                  </View>
                </AppCard>
              </>
            ) : (
              <AppCard style={styles.settingsCard}>
                <InfoBanner
                  variant="info"
                  title="Cloud deletion requires sign-in"
                  description="Sign in to remove cloud-backed records from your account."
                />
              </AppCard>
            )}

            <AppCard style={styles.settingsCard}>
              <View style={styles.stackBlock}>
                <View style={styles.deleteIntro}>
                  <Text style={styles.cardTitle}>Delete all account data</Text>
                  <Text style={styles.helperText}>
                    Full account deletion is unavailable in Beta 3. Use the separate cloud deletion controls above for supported backed-up records.
                  </Text>
                </View>
                <AppButton variant="outline" fullWidth disabled>
                  Delete all account data
                </AppButton>
              </View>
            </AppCard>
          </SettingsSection> : null}
        </>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    paddingTop: Platform.select({ web: 96, default: Spacing.lg }),
    paddingBottom: Spacing.xxl + 80,
    gap: Spacing.xl,
  },
  titleBlock: {
    gap: Spacing.xs,
  },
  backLink: {
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  backLinkText: {
    color: Colors.light.primary,
    fontSize: FontSize.md,
    lineHeight: 21,
    fontWeight: '600',
  },
  screenTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xl,
    lineHeight: 31,
    fontWeight: '700',
  },
  screenSubtitle: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  overviewCard: {
    gap: Spacing.lg,
  },
  overviewCopy: {
    gap: Spacing.xs,
  },
  overviewStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statCard: {
    flexGrow: 1,
    flexBasis: 96,
    gap: Spacing.xs,
    padding: Spacing.md,
    backgroundColor: Colors.light.softBlue,
    borderRadius: Radius.lg,
  },
  statLabel: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  statValue: {
    color: Colors.light.textPrimary,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
  },
  section: {
    gap: Spacing.md,
  },
  formCard: {
    gap: Spacing.lg,
  },
  settingsCard: {
    gap: Spacing.lg,
  },
  settingsLinkRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
  },
  settingsLinkCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  settingsLinkTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 21,
    fontWeight: '600',
  },
  settingsLinkDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  settingsLinkValueWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  settingsLinkValue: {
    color: Colors.light.primary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '600',
  },
  settingsLinkChevron: {
    color: Colors.light.disabledText,
    fontSize: 24,
    lineHeight: 24,
  },
  aiHistoryStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  aiHistoryStat: {
    flexGrow: 1,
    flexBasis: 130,
    gap: Spacing.xs,
    padding: Spacing.md,
    backgroundColor: Colors.light.softBlue,
    borderRadius: Radius.lg,
  },
  stackBlock: {
    gap: Spacing.md,
  },
  cardEyebrow: {
    color: Colors.light.primary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  cardTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '600',
  },
  helperText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  locationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  locationField: {
    flexGrow: 1,
    flexBasis: 220,
  },
  choiceList: {
    gap: Spacing.sm,
  },
  choice: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.lg,
  },
  choiceSelected: {
    backgroundColor: Colors.light.softRed,
    borderColor: Colors.light.primary,
  },
  choicePressed: {
    opacity: 0.75,
  },
  radio: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.light.disabledText,
    borderRadius: Radius.pill,
  },
  radioSelected: {
    borderColor: Colors.light.primary,
  },
  radioDot: {
    width: 12,
    height: 12,
    backgroundColor: Colors.light.primary,
    borderRadius: Radius.pill,
  },
  choiceCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  choiceLabel: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 21,
    fontWeight: '600',
  },
  choiceDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.lg,
  },
  switchCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  reminderList: {
    gap: Spacing.md,
  },
  reminderCard: {
    minHeight: 104,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  testReminderCard: {
    gap: Spacing.md,
  },
  reminderMeta: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  modalScrim: {
    ...StyleSheet.absoluteFill,
  },
  modalCard: {
    gap: Spacing.lg,
    padding: Spacing.xl,
    backgroundColor: Colors.light.card,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  modalTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  modalBody: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  modalActions: {
    gap: Spacing.sm,
  },
  loadingCard: {
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  deleteCard: {
    gap: Spacing.lg,
    borderColor: Colors.light.softRed,
  },
  deleteIntro: {
    gap: Spacing.sm,
  },
  deleteConfirm: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  actionButton: {
    flexGrow: 1,
    flexBasis: 180,
  },
});
