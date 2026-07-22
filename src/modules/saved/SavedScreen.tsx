import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { PhraseCard } from '@/components/modules/PhraseCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useSavedDocumentSummaries } from '@/hooks/useSavedDocumentSummaries';
import { useSavedGroceryScans } from '@/hooks/useSavedGroceryScans';
import { useSavedPhrases } from '@/hooks/useSavedPhrases';
import { useSavedPhraseSync } from '@/hooks/useSavedPhraseSync';
import { useAiHistory } from '@/hooks/useAiHistory';
import { useAuth } from '@/hooks/useAuth';
import { useStoredState } from '@/hooks/useStoredState';
import { useUserProfile } from '@/hooks/useUserProfile';
import {
  getLastAiHistoryPreviewSyncAt,
  pullAiHistoryPreviewsFromCloud,
  syncAiHistoryPreviewsToCloud,
} from '@/services/sync/aiHistorySyncService';
import {
  getLastGroceryScanSyncAt,
  pullGroceryScansFromCloud,
  syncGroceryScansToCloud,
} from '@/services/sync/groceryScanSyncService';
import type { DocumentLanguageMode, DocumentType } from '@/modules/document/document.types';
import type { GroceryConcern, GroceryLanguageMode } from '@/modules/grocery/grocery.types';
import { copyPhraseToClipboard } from '@/services/phraseClipboard';
import type { SavedPhrase, SavedPhraseSourceModule } from '@/types/savedPhrase';
import type { AiHistoryItem, AiHistoryResultSource, AiHistorySourceModule } from '@/types/aiHistory';
import {
  createDefaultCloudSyncSettings,
  normalizeCloudSyncSettings,
  type CloudSyncSettings,
} from '@/types/cloudSync';

type SavedAddress = {
  id: string;
  postalCode: string;
  prefecture: string;
  city: string;
  ward?: string;
  street: string;
  building?: string;
  roomNumber?: string;
  formattedJapanese: string;
  formattedEnglish?: string;
  createdAt: string;
  updatedAt: string;
};

type SavedSectionKey = 'phrases' | 'documents' | 'address' | 'groceries' | 'future';
type HistoryModuleFilter = 'all' | AiHistorySourceModule;
type AiHistorySyncStatus = 'local-only' | 'cloud-off' | 'sensitive-off' | 'off' | 'on';

type SavedSearchHit = {
  key: string;
  label: string;
  description: string;
  savedAt?: string;
  sectionKey: SavedSectionKey;
};

const SOURCE_LABELS: Record<SavedPhraseSourceModule, string> = {
  clinic: 'Clinic',
  conversation: 'Conversation',
  work: 'Work',
};

const SOURCE_ORDER: SavedPhraseSourceModule[] = ['clinic', 'conversation', 'work'];

const FUTURE_SAVED_SECTIONS = [
  {
    title: 'Saved emergency contacts',
    description: 'Prepared emergency contacts will appear here when contact saving is added.',
  },
];

const HISTORY_SOURCE_LABELS: Record<AiHistoryResultSource, string> = {
  mock: 'Mock',
  geminiText: 'Gemini text',
  geminiImage: 'Gemini image',
  mockOcr: 'Mock OCR',
};

const HISTORY_MODULE_LABELS: Record<AiHistorySourceModule, string> = {
  document: 'Document',
  grocery: 'Grocery',
  conversation: 'Conversation',
  clinic: 'Clinic',
  work: 'Work',
};

function getAiHistorySyncStatusLabel(status: AiHistorySyncStatus) {
  switch (status) {
    case 'local-only':
      return 'Local only';
    case 'cloud-off':
      return 'Cloud backup off';
    case 'sensitive-off':
      return 'Sensitive backup off';
    case 'off':
      return 'Cloud backup on';
    case 'on':
      return 'Sensitive backup on';
  }
}

const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  cityHall: 'City hall',
  apartment: 'Apartment',
  bill: 'Bill',
  clinic: 'Clinic',
  work: 'Work',
  school: 'School',
  delivery: 'Delivery',
  other: 'Bank / Insurance / Other',
};

const DOCUMENT_LANGUAGE_LABELS: Record<DocumentLanguageMode, string> = {
  english: 'English',
  taglish: 'Taglish',
};

const GROCERY_LANGUAGE_LABELS: Record<GroceryLanguageMode, string> = {
  english: 'English',
  taglish: 'Taglish',
};

const GROCERY_CONCERN_LABELS: Record<GroceryConcern, string> = {
  allergies: 'Allergies',
  pork: 'Pork',
  alcohol: 'Alcohol',
  caffeine: 'Caffeine',
  spicyFood: 'Spicy food',
  dairy: 'Dairy',
  seafood: 'Seafood',
  vegetarianConcern: 'Vegetarian concern',
  expirationDate: 'Expiration date',
  cookingInstructions: 'Cooking instructions',
};

function formatSavedDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Unknown date';

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function formatSavedDateShort(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown date';

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanOptionalString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function normalizeSavedAddress(value: unknown): SavedAddress | null {
  if (!isPlainObject(value)) return null;

  const requiredFields = [
    value.id,
    value.postalCode,
    value.prefecture,
    value.city,
    value.street,
    value.formattedJapanese,
    value.createdAt,
    value.updatedAt,
  ];

  if (requiredFields.some((field) => typeof field !== 'string' || !field.trim())) {
    return null;
  }

  const createdAt = String(value.createdAt).trim();
  const updatedAt = String(value.updatedAt).trim();

  if (Number.isNaN(Date.parse(createdAt)) || Number.isNaN(Date.parse(updatedAt))) {
    return null;
  }

  return {
    id: String(value.id).trim(),
    postalCode: String(value.postalCode).trim(),
    prefecture: String(value.prefecture).trim(),
    city: String(value.city).trim(),
    ward: cleanOptionalString(value.ward),
    street: String(value.street).trim(),
    building: cleanOptionalString(value.building),
    roomNumber: cleanOptionalString(value.roomNumber),
    formattedJapanese: String(value.formattedJapanese).trim(),
    formattedEnglish: cleanOptionalString(value.formattedEnglish),
    createdAt,
    updatedAt,
  };
}

function phraseMatchesQuery(phrase: SavedPhrase, query: string) {
  const normalizedQuery = query.trim().toLowerCase();

  if (!normalizedQuery) return true;

  return [
    phrase.sourceModule,
    SOURCE_LABELS[phrase.sourceModule],
    phrase.situation,
    phrase.category,
    phrase.japanese,
    phrase.romaji,
    phrase.englishMeaning,
    phrase.taglishMeaning ?? '',
    phrase.notes ?? '',
  ]
    .join(' ')
    .toLowerCase()
    .includes(normalizedQuery);
}

function documentMatchesQuery(summary: { documentType: DocumentType; inputPreview: string; simpleSummary: string; translation: string; suggestedAction: string; warnings: string[]; languageMode: DocumentLanguageMode; importantFields: { label: string; value: string; explanation?: string }[] }, query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  return [
    DOCUMENT_TYPE_LABELS[summary.documentType],
    DOCUMENT_LANGUAGE_LABELS[summary.languageMode],
    summary.inputPreview,
    summary.simpleSummary,
    summary.translation,
    summary.suggestedAction,
    summary.warnings.join(' '),
    summary.importantFields
      .map((field) => `${field.label} ${field.value} ${field.explanation ?? ''}`)
      .join(' '),
  ]
    .join(' ')
    .toLowerCase()
    .includes(normalizedQuery);
}

function groceryMatchesQuery(scan: { productType: string; inputPreview: string; extractedText?: string; simpleExplanation: string; ingredientsSummary: string; allergenWarnings: string[]; dietaryWarnings: string[]; concerns: GroceryConcern[]; expirationInfo: string; storageInfo: string; cookingInstructions: string; suggestedAction: string; disclaimer: string; languageMode: GroceryLanguageMode }, query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  return [
    GROCERY_LANGUAGE_LABELS[scan.languageMode],
    scan.productType,
    scan.inputPreview,
    scan.extractedText ?? '',
    scan.simpleExplanation,
    scan.ingredientsSummary,
    scan.allergenWarnings.join(' '),
    scan.dietaryWarnings.join(' '),
    scan.concerns.map((concern) => GROCERY_CONCERN_LABELS[concern]).join(' '),
    scan.expirationInfo,
    scan.storageInfo,
    scan.cookingInstructions,
    scan.suggestedAction,
    scan.disclaimer,
  ]
    .join(' ')
    .toLowerCase()
    .includes(normalizedQuery);
}

function addressMatchesQuery(address: SavedAddress | null, query: string) {
  if (!address) return false;

  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  return [
    address.postalCode,
    address.prefecture,
    address.city,
    address.ward ?? '',
    address.street,
    address.building ?? '',
    address.roomNumber ?? '',
    address.formattedJapanese,
    address.formattedEnglish ?? '',
  ]
    .join(' ')
    .toLowerCase()
    .includes(normalizedQuery);
}

function sortByNewest<T extends { createdAt: string }>(items: T[]) {
  return [...items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

function normalizeHistoryPreview(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

function historyMatchesQuery(item: AiHistoryItem, query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  return [
    item.title,
    item.inputPreview,
    item.resultPreview,
    item.resultSource,
    item.sourceModule,
    item.warnings?.join(' ') ?? '',
    item.disclaimer ?? '',
  ]
    .join(' ')
    .toLowerCase()
    .includes(normalizedQuery);
}

function countVisibleSections(values: Array<number | null>) {
  return values.reduce<number>((total, value) => total + (value !== null && value > 0 ? 1 : 0), 0);
}

function SavedSummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function SavedSectionShell({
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

function SavedSearchChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        pressed && styles.chipPressed,
      ]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function SavedHighlightCard({
  title,
  description,
  value,
  badge,
}: {
  title: string;
  description: string;
  value: string;
  badge: string;
}) {
  return (
    <AppCard style={styles.highlightCard}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderCopy}>
          <Text style={styles.cardEyebrow}>{title}</Text>
          <Text style={styles.cardTitle}>{value}</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      </View>
      <Text style={styles.cardDescription}>{description}</Text>
    </AppCard>
  );
}

type GrocerySyncStatus = 'local-only' | 'cloud-off' | 'sensitive-off' | 'off' | 'on';

function getGrocerySyncStatusLabel(status: GrocerySyncStatus) {
  switch (status) {
    case 'local-only':
      return 'Local only';
    case 'cloud-off':
      return 'Cloud backup off';
    case 'sensitive-off':
      return 'Sensitive backup off';
    case 'off':
      return 'Cloud backup on';
    case 'on':
      return 'Sensitive backup on';
  }
}

export function SavedScreen() {
  const { user } = useAuth();
  const { value: userProfile } = useUserProfile();
  const { savedPhrases, isLoading, isSaving, error, removePhrase } = useSavedPhrases();
  const {
    savedDocumentSummaries,
    isLoading: isLoadingDocumentSummaries,
    isSaving: isSavingDocumentSummary,
    error: savedDocumentSummaryError,
    removeDocumentSummary,
  } = useSavedDocumentSummaries();
  const {
    savedGroceryScans,
    isLoading: isLoadingGroceryScans,
    isSaving: isSavingGroceryScan,
    error: savedGroceryScanError,
    removeGroceryScan,
  } = useSavedGroceryScans();
  const {
    aiHistory,
    isLoading: isLoadingAiHistory,
    isSaving: isSavingAiHistory,
    error: aiHistoryError,
    removeAiHistoryItem,
    clearAiHistory,
  } = useAiHistory();
  const { value: storedCloudSyncSettings } = useStoredState<CloudSyncSettings>(
    STORAGE_KEYS.CLOUD_SYNC_SETTINGS,
    {
      enabled: false,
      syncExpenses: false,
      syncSavedPhrases: false,
      syncGarbageSettings: false,
      syncSensitiveData: false,
      syncDocumentSummaries: false,
      syncGroceryScans: false,
      syncAiHistoryPreviews: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  );
  const {
    status: savedPhraseSyncStatus,
    syncSettings: savedPhraseSyncSettings,
    isRefreshing: isLoadingSavedPhraseSync,
    isSyncing: isSavingSavedPhraseSync,
    error: savedPhraseSyncError,
    syncNow: syncSavedPhrasesNow,
  } = useSavedPhraseSync();
  const { value: storedAddress, error: savedAddressError } = useStoredState<unknown>(
    STORAGE_KEYS.SAVED_ADDRESS,
    null,
  );
  const [query, setQuery] = useState('');
  const [selectedSource, setSelectedSource] = useState<SavedPhraseSourceModule | 'all'>('all');
  const [selectedHistoryModule, setSelectedHistoryModule] = useState<HistoryModuleFilter>('all');
  const [copiedPhraseId, setCopiedPhraseId] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const [isSyncingGroceryScans, setIsSyncingGroceryScans] = useState(false);
  const [lastGroceryScanSyncedAt, setLastGroceryScanSyncedAt] = useState<string | null>(null);
  const [isSyncingAiHistory, setIsSyncingAiHistory] = useState(false);
  const [lastAiHistoryPreviewSyncedAt, setLastAiHistoryPreviewSyncedAt] = useState<string | null>(
    null,
  );
  const savedAddress = normalizeSavedAddress(storedAddress);
  const cloudSyncSettings = normalizeCloudSyncSettings(storedCloudSyncSettings);
  const beginnerMode = userProfile?.beginnerMode ?? true;
  const aiHistorySyncStatus: AiHistorySyncStatus = !user
    ? 'local-only'
    : !cloudSyncSettings.enabled
      ? 'cloud-off'
      : !cloudSyncSettings.syncSensitiveData
        ? 'sensitive-off'
        : cloudSyncSettings.syncAiHistoryPreviews
          ? 'on'
          : 'off';
  const aiHistorySyncStatusLabel = getAiHistorySyncStatusLabel(aiHistorySyncStatus);
  const grocerySyncStatus: GrocerySyncStatus = !user
    ? 'local-only'
    : !cloudSyncSettings.enabled
      ? 'cloud-off'
      : !cloudSyncSettings.syncSensitiveData
        ? 'sensitive-off'
        : cloudSyncSettings.syncGroceryScans
          ? 'on'
          : 'off';
  const grocerySyncStatusLabel = getGrocerySyncStatusLabel(grocerySyncStatus);

  useEffect(() => {
    setLastGroceryScanSyncedAt(cloudSyncSettings.lastGroceryScanSyncedAt ?? null);
  }, [cloudSyncSettings.lastGroceryScanSyncedAt]);

  useEffect(() => {
    setLastAiHistoryPreviewSyncedAt(cloudSyncSettings.lastAiHistoryPreviewSyncedAt ?? null);
  }, [cloudSyncSettings.lastAiHistoryPreviewSyncedAt]);

  const canSyncGroceryScans = Boolean(
    user && cloudSyncSettings.enabled && cloudSyncSettings.syncSensitiveData && cloudSyncSettings.syncGroceryScans,
  );
  const canSyncAiHistory = Boolean(
    user &&
      cloudSyncSettings.enabled &&
      cloudSyncSettings.syncSensitiveData &&
      cloudSyncSettings.syncAiHistoryPreviews,
  );

  const handleSyncGroceryScansNow = async () => {
    if (!canSyncGroceryScans || isSyncingGroceryScans) return;

    setIsSyncingGroceryScans(true);

    try {
      const pushResult = await syncGroceryScansToCloud();
      if (!pushResult.ok) {
        throw new Error(pushResult.error ?? 'Grocery scans could not be uploaded.');
      }

      const pullResult = await pullGroceryScansFromCloud();
      if (!pullResult.ok) {
        throw new Error(pullResult.error ?? 'Grocery scans could not be restored.');
      }

      const updatedAt = await getLastGroceryScanSyncAt();
      setLastGroceryScanSyncedAt(updatedAt ?? pullResult.syncedAt ?? null);
    } catch (caughtError) {
      Alert.alert(
        'Grocery scan sync issue',
        caughtError instanceof Error ? caughtError.message : 'Grocery scans could not be synced.',
      );
    } finally {
      setIsSyncingGroceryScans(false);
    }
  };

  const handleSyncAiHistoryPreviewsNow = async () => {
    if (!canSyncAiHistory || isSyncingAiHistory) return;

    setIsSyncingAiHistory(true);

    try {
      const pushResult = await syncAiHistoryPreviewsToCloud();
      if (!pushResult.ok) {
        throw new Error(pushResult.error ?? 'AI history could not be uploaded.');
      }

      const pullResult = await pullAiHistoryPreviewsFromCloud();
      if (!pullResult.ok) {
        throw new Error(pullResult.error ?? 'AI history could not be restored.');
      }

      const updatedAt = await getLastAiHistoryPreviewSyncAt();
      setLastAiHistoryPreviewSyncedAt(updatedAt ?? pullResult.syncedAt ?? null);
    } catch (caughtError) {
      Alert.alert(
        'AI history sync issue',
        caughtError instanceof Error ? caughtError.message : 'AI history could not be synced.',
      );
    } finally {
      setIsSyncingAiHistory(false);
    }
  };

  const filteredPhrases = useMemo(() => {
    return savedPhrases.filter((phrase) => {
      const sourceMatches = selectedSource === 'all' || phrase.sourceModule === selectedSource;
      return sourceMatches && phraseMatchesQuery(phrase, query);
    });
  }, [query, savedPhrases, selectedSource]);

  const filteredDocumentSummaries = useMemo(() => {
    return savedDocumentSummaries.filter((summary) => documentMatchesQuery(summary, query));
  }, [query, savedDocumentSummaries]);

  const filteredGroceryScans = useMemo(() => {
    return savedGroceryScans.filter((scan) => groceryMatchesQuery(scan, query));
  }, [query, savedGroceryScans]);

  const filteredAiHistory = useMemo(() => {
    return sortByNewest(aiHistory).filter((item) => {
      const moduleMatches =
        selectedHistoryModule === 'all' || item.sourceModule === selectedHistoryModule;
      return moduleMatches && historyMatchesQuery(item, query);
    });
  }, [aiHistory, query, selectedHistoryModule]);

  const filteredAddress = useMemo(() => {
    if (!savedAddress) return null;
    return addressMatchesQuery(savedAddress, query) ? savedAddress : null;
  }, [query, savedAddress]);

  const latestPhrases = useMemo(() => sortByNewest(filteredPhrases).slice(0, 3), [filteredPhrases]);
  const latestDocumentSummaries = useMemo(
    () => sortByNewest(filteredDocumentSummaries).slice(0, 2),
    [filteredDocumentSummaries],
  );
  const latestGroceryScans = useMemo(
    () => sortByNewest(filteredGroceryScans).slice(0, 2),
    [filteredGroceryScans],
  );
  const hasAiHistory = aiHistory.length > 0;

  const phrasesBySource = useMemo(() => {
    return SOURCE_ORDER.reduce<Record<SavedPhraseSourceModule, SavedPhrase[]>>(
      (groups, sourceModule) => {
        groups[sourceModule] = filteredPhrases.filter((phrase) => phrase.sourceModule === sourceModule);
        return groups;
      },
      { clinic: [], conversation: [], work: [] },
    );
  }, [filteredPhrases]);

  const handleCopyPhrase = async (phrase: SavedPhrase) => {
    const didCopy = await copyPhraseToClipboard(phrase.japanese);

    setCopiedPhraseId(phrase.id);
    setCopyMessage(
      didCopy
        ? 'Japanese phrase copied.'
        : 'Select the Japanese phrase text above to copy it on this device.',
    );
  };

  const handleCopyAddress = async () => {
    if (!savedAddress) return;

    const didCopy = await copyPhraseToClipboard(savedAddress.formattedJapanese);

    setCopyMessage(
      didCopy
        ? 'Japanese address copied.'
        : 'Select the Japanese address text below to copy it on this device.',
    );
  };

  const hasAnyResults =
    filteredPhrases.length > 0 ||
    filteredDocumentSummaries.length > 0 ||
    filteredGroceryScans.length > 0 ||
    Boolean(filteredAddress);

  const overviewCount =
    savedPhrases.length + savedDocumentSummaries.length + savedGroceryScans.length + (savedAddress ? 1 : 0);
  const visibleSavedTypes = countVisibleSections([
    savedPhrases.length,
    savedDocumentSummaries.length,
    savedGroceryScans.length,
    savedAddress ? 1 : 0,
  ]);

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent}>
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Saved
        </Text>
        <Text style={styles.screenSubtitle}>
          {beginnerMode
            ? 'Revisit useful phrases, summaries, addresses, and scans.'
            : 'Revisit useful Japanese phrases, document summaries, addresses, and label checks.'}
        </Text>
      </View>

      <AppCard style={styles.overviewCard}>
        <View style={styles.overviewTopRow}>
          <View style={styles.overviewCopy}>
            <Text style={styles.cardEyebrow}>At a glance</Text>
            <Text style={styles.overviewTitle}>{overviewCount} saved items</Text>
            <Text style={styles.cardDescription}>
              {beginnerMode
                ? `${visibleSavedTypes} type${visibleSavedTypes === 1 ? '' : 's'} ready to reopen.`
                : `${visibleSavedTypes} saved type${visibleSavedTypes === 1 ? '' : 's'} are ready to reopen.`}
            </Text>
          </View>
          <View style={styles.overviewActionStack}>
            <AppButton variant="outline" onPress={() => setQuery('')} disabled={!query}>
              Clear search
            </AppButton>
          </View>
        </View>
        <View style={styles.overviewStatsRow}>
          <SavedSummaryStat label="Phrases" value={`${savedPhrases.length}`} />
          <SavedSummaryStat label="Documents" value={`${savedDocumentSummaries.length}`} />
          <SavedSummaryStat label="Grocery scans" value={`${savedGroceryScans.length}`} />
          <SavedSummaryStat label="Address" value={savedAddress ? 'Saved' : 'Empty'} />
        </View>
      </AppCard>

      <AppCard style={styles.historyCard}>
        <SectionHeader
          title="Saved phrase sync"
          description={
            beginnerMode
              ? 'Optional cloud backup for saved phrases.'
              : 'Optional cloud backup for Clinic, Conversation, and Work phrases only.'
          }
        />
        <InfoBanner
          variant={savedPhraseSyncSettings.syncSavedPhrases ? 'success' : 'info'}
          title={
            !savedPhraseSyncStatus?.isSignedIn
              ? 'Guest mode'
              : savedPhraseSyncSettings.syncSavedPhrases
              ? 'Cloud backup on'
              : 'Local only'
          }
          description={
            !savedPhraseSyncStatus?.isSignedIn
              ? 'Sign in to enable optional cloud backup.'
              : savedPhraseSyncSettings.syncSavedPhrases
              ? beginnerMode
                ? 'Saved phrases can sync to your account.'
                : 'Saved phrases can sync to your Supabase account.'
              : beginnerMode
                ? 'Saved phrases stay on this device until you enable cloud backup.'
                : 'Saved phrases stay on this device until you enable cloud backup.'
          }
        />
        <Text style={styles.helperText}>
          {savedPhraseSyncStatus?.notice ??
            'Saved phrases are stored on this device. They will sync when cloud backup is available.'}
        </Text>
        {savedPhraseSyncSettings.lastSavedPhraseSyncedAt ? (
          <Text style={styles.helperText}>
            Last synced: {new Date(savedPhraseSyncSettings.lastSavedPhraseSyncedAt).toLocaleString()}
          </Text>
        ) : null}
        <View style={styles.historyActionRow}>
          {isLoadingSavedPhraseSync || isSavingSavedPhraseSync ? (
            <ActivityIndicator color={Colors.light.primary} />
          ) : null}
          {savedPhraseSyncSettings.syncSavedPhrases ? (
            <AppButton variant="outline" onPress={() => void syncSavedPhrasesNow()}>
              Sync now
            </AppButton>
          ) : null}
        </View>
      </AppCard>

      {copyMessage ? <InfoBanner title="Copy helper" description={copyMessage} /> : null}

      {error ? <InfoBanner variant="danger" title="Saved phrase problem" description={error} /> : null}

      {savedDocumentSummaryError ? (
        <InfoBanner
          variant="danger"
          title="Saved document problem"
          description={savedDocumentSummaryError}
        />
      ) : null}

      {savedGroceryScanError ? (
        <InfoBanner
          variant="danger"
          title="Saved grocery problem"
          description={savedGroceryScanError}
        />
      ) : null}
      {aiHistoryError ? <InfoBanner variant="danger" title="AI history problem" description={aiHistoryError} /> : null}

      {savedAddressError ? (
        <InfoBanner
          variant="warning"
          title="Saved address problem"
          description="Saved address data could not be loaded right now."
        />
      ) : null}

      <SavedSectionShell
        title="Find saved items"
        description="Search across phrases, documents, grocery scans, and your address. Filters stay compact so the page is quick to scan."
      >
        <AppTextInput
          label="Search saved items"
          value={query}
          placeholder="Example: fever, train, work, arigatou"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setQuery}
        />

        <View style={styles.chipGrid}>
          <SavedSearchChip
            label="All"
            selected={selectedSource === 'all'}
            onPress={() => setSelectedSource('all')}
          />
          {SOURCE_ORDER.map((sourceModule) => (
            <SavedSearchChip
              key={sourceModule}
              label={SOURCE_LABELS[sourceModule]}
              selected={selectedSource === sourceModule}
              onPress={() => setSelectedSource(sourceModule)}
            />
          ))}
        </View>
      </SavedSectionShell>

      <SavedSectionShell
        title="AI history"
        description={
          beginnerMode
            ? 'Recent helper activity stays on this device unless you back it up.'
            : 'Recent helper activity stays on this device only unless you explicitly save the full result elsewhere.'
        }
      >
        <AppCard style={styles.historyCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderCopy}>
              <Text style={styles.cardEyebrow}>Cloud sync</Text>
              <Text style={styles.cardTitle}>{aiHistorySyncStatusLabel}</Text>
            </View>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {cloudSyncSettings.syncAiHistoryPreviews ? 'Synced' : 'Local'}
              </Text>
            </View>
          </View>
          <Text style={styles.cardDescription}>
            {beginnerMode
              ? 'AI history is stored on this device and can sync later.'
              : 'AI history is stored on this device. It will sync when cloud backup is available.'}
          </Text>
          <Text style={styles.cardDescription}>
            {aiHistorySyncStatus === 'local-only'
              ? 'Local only. Sign in to back up AI history previews.'
              : aiHistorySyncStatus === 'cloud-off'
                ? 'Cloud backup off. AI history stays local-only.'
                : aiHistorySyncStatus === 'sensitive-off'
                  ? 'Sensitive backup off. AI history stays local-only.'
                  : aiHistorySyncStatus === 'on'
                    ? 'Sensitive backup on. AI history preview sync can run when enabled.'
                    : 'Cloud backup is on.'}
          </Text>
          {lastAiHistoryPreviewSyncedAt ? (
            <Text style={styles.metaText}>
              Last synced: {new Date(lastAiHistoryPreviewSyncedAt).toLocaleString()}
            </Text>
          ) : null}
          <AppButton
            variant="primary"
            fullWidth
            loading={isSyncingAiHistory}
            disabled={!canSyncAiHistory}
            onPress={() => void handleSyncAiHistoryPreviewsNow()}>
            Sync AI history previews now
          </AppButton>
          <SectionHeader
            title="Recent AI/helper activity"
            description={
              beginnerMode
                ? 'Review recent local results or clear the log.'
                : 'Review recent local results, filter by module, or clear the full log.'
            }
          />
          <View style={styles.historyFilterRow}>
            <SavedSearchChip
              label="All"
              selected={selectedHistoryModule === 'all'}
              onPress={() => setSelectedHistoryModule('all')}
            />
            {(['document', 'grocery', 'conversation', 'clinic', 'work'] as const).map((module) => (
              <SavedSearchChip
                key={module}
                label={HISTORY_MODULE_LABELS[module]}
                selected={selectedHistoryModule === module}
                onPress={() => setSelectedHistoryModule(module)}
              />
            ))}
          </View>
          <InfoBanner
            title="Local-only history"
            description="AI history is stored locally on this device. Full images and API keys are not stored."
          />
          <View style={styles.historyActionRow}>
            <AppButton
              variant="outline"
              onPress={() => void clearAiHistory()}
              disabled={!hasAiHistory || isSavingAiHistory}>
              {isSavingAiHistory ? 'Clearing…' : 'Clear AI history'}
            </AppButton>
          </View>
          {isLoadingAiHistory ? (
            <EmptyState
              title="Loading AI history…"
              description="Recent helper activity will appear here once it is loaded."
            />
          ) : filteredAiHistory.length === 0 ? (
            <EmptyState
              title="No AI history yet."
              description="When you use document, grocery, or phrase helpers, recent results can appear here."
            />
          ) : (
            <View style={styles.historyList}>
              {filteredAiHistory.map((item) => (
                <AppCard key={item.id} style={styles.historyItemCard}>
                  <View style={styles.historyHeaderRow}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{HISTORY_SOURCE_LABELS[item.resultSource]}</Text>
                    </View>
                  </View>
                  <Text style={styles.metaText}>
                    {HISTORY_MODULE_LABELS[item.sourceModule]} • {formatSavedDateShort(item.createdAt)}
                  </Text>
                  {!beginnerMode ? (
                    <>
                      <Text style={styles.cardEyebrow}>Input preview</Text>
                      <Text style={styles.cardDescription}>{normalizeHistoryPreview(item.inputPreview)}</Text>
                    </>
                  ) : null}
                  <Text style={styles.cardEyebrow}>Result preview</Text>
                  <Text style={styles.cardDescription}>{normalizeHistoryPreview(item.resultPreview)}</Text>
                  {!beginnerMode && item.warnings?.length ? (
                    <>
                      <Text style={styles.cardEyebrow}>Warnings</Text>
                      {item.warnings.map((warning) => (
                        <Text key={warning} style={styles.cardDescription}>
                          • {warning}
                        </Text>
                      ))}
                    </>
                  ) : null}
                  {!beginnerMode && item.disclaimer ? (
                    <>
                      <Text style={styles.cardEyebrow}>Disclaimer</Text>
                      <Text style={styles.cardDescription}>{item.disclaimer}</Text>
                    </>
                  ) : null}
                  <AppButton
                    variant="outline"
                    disabled={isSavingAiHistory}
                    onPress={() => void removeAiHistoryItem(item.id)}>
                    {isSavingAiHistory ? 'Removing…' : 'Remove history item'}
                  </AppButton>
                </AppCard>
              ))}
            </View>
          )}
        </AppCard>
      </SavedSectionShell>

      <SavedSectionShell
        title="Recently saved"
        description="The newest items are grouped here first so you can reopen something fast."
      >
        {!isLoading && !hasAnyResults ? (
          <EmptyState
            title="No saved items match your search."
            description="Try a different word, switch to All sources, or clear search to see everything again."
          />
        ) : null}

        {latestPhrases.length > 0 ? (
          <View style={styles.sectionStack}>
        <SectionHeader
          title="Saved phrases"
          description={
            beginnerMode
              ? `${latestPhrases.length} shown from ${filteredPhrases.length} saved phrases`
              : `${latestPhrases.length} shown from ${filteredPhrases.length} saved phrase${filteredPhrases.length === 1 ? '' : 's'}`
          }
        />
            <View style={styles.phraseList}>
              {latestPhrases.map((phrase) => (
                <PhraseCard
                  key={phrase.id}
                  title={phrase.situation}
                  categoryLabel={phrase.category}
                  japanese={phrase.japanese}
                  romaji={phrase.romaji}
                  englishMeaning={phrase.englishMeaning}
                  taglishMeaning={phrase.taglishMeaning}
                  notes={phrase.notes}
                  badgeLabel={undefined}
                  sourceModuleLabel={SOURCE_LABELS[phrase.sourceModule]}
                  isCopied={copiedPhraseId === phrase.id}
                  isSaved
                  onCopy={() => void handleCopyPhrase(phrase)}
                  onToggleSave={() => void removePhrase(phrase.id)}
                  unsaveLabel={isSaving ? 'Removing…' : 'Remove saved'}
                />
              ))}
            </View>
          </View>
        ) : null}

        {latestDocumentSummaries.length > 0 ? (
          <View style={styles.sectionStack}>
            <SectionHeader
              title="Saved document summaries"
              description={
                beginnerMode
                  ? `${latestDocumentSummaries.length} shown from ${filteredDocumentSummaries.length} saved summaries`
                  : `${latestDocumentSummaries.length} shown from ${filteredDocumentSummaries.length} saved summar${filteredDocumentSummaries.length === 1 ? 'y' : 'ies'}`
              }
            />
            <View style={styles.placeholderGrid}>
              {latestDocumentSummaries.map((summary) => (
                <AppCard key={summary.id} style={styles.placeholderCard}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>{DOCUMENT_TYPE_LABELS[summary.documentType]}</Text>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>Saved</Text>
                    </View>
                  </View>
                  <Text style={styles.cardDescription}>
                    {DOCUMENT_LANGUAGE_LABELS[summary.languageMode]} • Saved {formatSavedDate(summary.createdAt)}
                  </Text>
                  {!beginnerMode ? (
                    <>
                      <Text style={styles.cardEyebrow}>Input preview</Text>
                      <Text style={styles.cardDescription}>{summary.inputPreview}</Text>
                    </>
                  ) : null}
                  <Text style={styles.cardEyebrow}>Simple summary</Text>
                  <Text style={styles.cardDescription}>{summary.simpleSummary}</Text>
                  {!beginnerMode ? (
                    <>
                      <Text style={styles.cardEyebrow}>Important fields</Text>
                      {summary.importantFields.slice(0, 3).map((field) => (
                        <View key={`${field.label}-${field.value}`} style={styles.savedFieldBlock}>
                          <Text style={styles.cardDescription}>
                            {field.label}: {field.value}
                          </Text>
                          {field.explanation ? (
                            <Text style={styles.metaText}>{field.explanation}</Text>
                          ) : null}
                        </View>
                      ))}
                    </>
                  ) : null}
                  <Text style={styles.cardEyebrow}>Suggested action</Text>
                  <Text style={styles.cardDescription}>{summary.suggestedAction}</Text>
                  {!beginnerMode && summary.warnings.length > 0 ? (
                    <>
                      <Text style={styles.cardEyebrow}>Warnings</Text>
                      {summary.warnings.slice(0, 2).map((warning) => (
                        <Text key={warning} style={styles.cardDescription}>
                          • {warning}
                        </Text>
                      ))}
                    </>
                  ) : null}
                  <Text style={styles.cardEyebrow}>Disclaimer</Text>
                  <Text style={styles.cardDescription}>{summary.disclaimer}</Text>
                  <AppButton
                    variant="outline"
                    disabled={isSavingDocumentSummary}
                    accessibilityHint="Removes this saved document summary"
                    onPress={() => void removeDocumentSummary(summary.id)}>
                    {isSavingDocumentSummary ? 'Removing…' : 'Remove summary'}
                  </AppButton>
                </AppCard>
              ))}
            </View>
          </View>
        ) : null}

        {filteredAddress ? (
          <View style={styles.sectionStack}>
            <SectionHeader
              title="Saved address"
              description={
                beginnerMode
                  ? 'Keep one formatted address easy to reuse.'
                  : 'Keep one formatted address easy to reuse for forms and deliveries.'
              }
            />
            <AppCard style={styles.savedItemCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Japanese address</Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>Saved</Text>
                </View>
              </View>
              <Text selectable style={styles.addressText}>
                {filteredAddress.formattedJapanese}
              </Text>
              {filteredAddress.formattedEnglish ? (
                <Text selectable style={styles.cardDescription}>
                  {filteredAddress.formattedEnglish}
                </Text>
              ) : null}
              <Text style={styles.metaText}>{formatSavedDateShort(filteredAddress.updatedAt)}</Text>
              <AppButton
                variant="outline"
                accessibilityHint="Copies the saved Japanese address"
                onPress={() => void handleCopyAddress()}>
                Copy address
              </AppButton>
            </AppCard>
          </View>
        ) : null}

        {latestGroceryScans.length > 0 ? (
          <View style={styles.sectionStack}>
            <SectionHeader
              title="Saved grocery scans"
              description={
                beginnerMode
                  ? `${latestGroceryScans.length} shown from ${filteredGroceryScans.length} saved scans`
                  : `${latestGroceryScans.length} shown from ${filteredGroceryScans.length} saved scan${filteredGroceryScans.length === 1 ? '' : 's'}`
              }
            />
            <AppCard style={styles.historyCard}>
              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderCopy}>
                  <Text style={styles.cardEyebrow}>Cloud sync</Text>
                  <Text style={styles.cardTitle}>{grocerySyncStatusLabel}</Text>
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {cloudSyncSettings.syncGroceryScans ? 'Synced' : 'Local'}
                  </Text>
                </View>
              </View>
              <Text style={styles.cardDescription}>
                Saved grocery scans are stored on this device. They will sync when cloud backup is available.
              </Text>
              <Text style={styles.cardDescription}>
                {grocerySyncStatus === 'local-only'
                  ? 'Local only. Sign in to back up saved grocery scans.'
                  : grocerySyncStatus === 'cloud-off'
                    ? 'Cloud backup off. Grocery scans stay local-only.'
                    : grocerySyncStatus === 'sensitive-off'
                      ? 'Sensitive backup off. Grocery scans stay local-only.'
                      : grocerySyncStatus === 'on'
                        ? 'Sensitive backup on. Grocery scan sync can run when enabled.'
                        : 'Cloud backup is on.'}
              </Text>
              {lastGroceryScanSyncedAt ? (
                <Text style={styles.metaText}>
                  Last synced: {new Date(lastGroceryScanSyncedAt).toLocaleString()}
                </Text>
              ) : null}
              <AppButton
                variant="primary"
                fullWidth
                loading={isSyncingGroceryScans}
                disabled={!canSyncGroceryScans}
                onPress={() => void handleSyncGroceryScansNow()}>
                Sync grocery scans now
              </AppButton>
            </AppCard>
            <View style={styles.placeholderGrid}>
              {latestGroceryScans.map((scan) => (
                <AppCard key={scan.id} style={styles.placeholderCard}>
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>{scan.productType}</Text>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>Saved</Text>
                    </View>
                  </View>
                  <Text style={styles.cardDescription}>
                    {GROCERY_LANGUAGE_LABELS[scan.languageMode]} • Saved {formatSavedDate(scan.createdAt)}
                  </Text>
                  {!beginnerMode ? (
                    <>
                      <Text style={styles.cardEyebrow}>Input preview</Text>
                      <Text style={styles.cardDescription}>{scan.inputPreview}</Text>
                    </>
                  ) : null}
                  <Text style={styles.cardEyebrow}>Simple explanation</Text>
                  <Text style={styles.cardDescription}>{scan.simpleExplanation}</Text>
                  {!beginnerMode ? <Text style={styles.cardEyebrow}>Ingredients</Text> : null}
                  {!beginnerMode ? <Text style={styles.cardDescription}>{scan.ingredientsSummary}</Text> : null}
                  {!beginnerMode && scan.allergenWarnings.length > 0 ? (
                    <>
                      <Text style={styles.cardEyebrow}>Allergy warnings</Text>
                      {scan.allergenWarnings.slice(0, 2).map((warning) => (
                        <Text key={warning} style={styles.cardDescription}>
                          • {warning}
                        </Text>
                      ))}
                    </>
                  ) : null}
                  {!beginnerMode && scan.dietaryWarnings.length > 0 ? (
                    <>
                      <Text style={styles.cardEyebrow}>Dietary warnings</Text>
                      {scan.dietaryWarnings.slice(0, 2).map((warning) => (
                        <Text key={warning} style={styles.cardDescription}>
                          • {warning}
                        </Text>
                      ))}
                    </>
                  ) : null}
                  {!beginnerMode && scan.concerns.length > 0 ? (
                    <>
                      <Text style={styles.cardEyebrow}>Selected concerns</Text>
                      <Text style={styles.cardDescription}>
                        {scan.concerns.map((concern) => GROCERY_CONCERN_LABELS[concern]).join(', ')}
                      </Text>
                    </>
                  ) : null}
                  {!beginnerMode ? (
                    <>
                      <Text style={styles.cardEyebrow}>Expiration / storage</Text>
                      <Text style={styles.cardDescription}>
                        {scan.expirationInfo} {scan.storageInfo}
                      </Text>
                      <Text style={styles.cardEyebrow}>Cooking instructions</Text>
                      <Text style={styles.cardDescription}>{scan.cookingInstructions}</Text>
                    </>
                  ) : null}
                  <Text style={styles.cardEyebrow}>Suggested action</Text>
                  <Text style={styles.cardDescription}>{scan.suggestedAction}</Text>
                  {!beginnerMode ? (
                    <>
                      <Text style={styles.cardEyebrow}>Disclaimer</Text>
                      <Text style={styles.cardDescription}>{scan.disclaimer}</Text>
                    </>
                  ) : null}
                  <AppButton
                    variant="outline"
                    disabled={isSavingGroceryScan}
                    accessibilityHint="Removes this saved grocery scan"
                    onPress={() => void removeGroceryScan(scan.id)}>
                    {isSavingGroceryScan ? 'Removing…' : 'Remove grocery scan'}
                  </AppButton>
                </AppCard>
              ))}
            </View>
          </View>
        ) : null}
      </SavedSectionShell>

      <SavedSectionShell
        title="Grouped by source"
        description={
          beginnerMode
            ? 'Phrase cards stay grouped by where you saved them.'
            : 'Phrase cards stay grouped by where you saved them, which makes the return path easier when you need a specific kind of help.'
        }
      >
        {isLoading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Loading saved phrases…</Text>
          </View>
        ) : null}

        {!isLoading && savedPhrases.length === 0 ? (
          <EmptyState
            title="No saved phrases yet."
            description="Save useful Japanese phrases from Clinic, Conversation, or Work so they are easy to reopen later."
          />
        ) : null}

        {!isLoading && savedPhrases.length > 0 && filteredPhrases.length === 0 ? (
          <EmptyState
            title="No saved phrases match your search."
            description="Try a simpler word or choose All sources."
          />
        ) : null}

        {!isLoading && filteredPhrases.length > 0 ? (
          <View style={styles.groupList}>
            {SOURCE_ORDER.map((sourceModule) => {
              const phrases = phrasesBySource[sourceModule];

              if (phrases.length === 0) return null;

              return (
                <View key={sourceModule} style={styles.sectionStack}>
                  <SectionHeader
                    title={SOURCE_LABELS[sourceModule]}
                    description={`${phrases.length} saved phrase${phrases.length === 1 ? '' : 's'}`}
                  />
                  <View style={styles.phraseList}>
                    {phrases.map((phrase) => (
                      <PhraseCard
                        key={phrase.id}
                        title={phrase.situation}
                        categoryLabel={phrase.category}
                        japanese={phrase.japanese}
                        romaji={phrase.romaji}
                        englishMeaning={phrase.englishMeaning}
                        taglishMeaning={phrase.taglishMeaning}
                        notes={phrase.notes}
                        badgeLabel={undefined}
                        sourceModuleLabel={SOURCE_LABELS[phrase.sourceModule]}
                        isCopied={copiedPhraseId === phrase.id}
                        isSaved
                        onCopy={() => void handleCopyPhrase(phrase)}
                        onToggleSave={() => void removePhrase(phrase.id)}
                        unsaveLabel={isSaving ? 'Removing…' : 'Remove saved'}
                      />
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}
      </SavedSectionShell>

      <SavedSectionShell
        title="Future saved items"
        description={
          beginnerMode
            ? 'These areas are placeholders for later modules.'
            : 'These areas are placeholders for later MVP modules.'
        }
      >
        <View style={styles.placeholderGrid}>
          {FUTURE_SAVED_SECTIONS.map((section) => (
            <AppCard key={section.title} style={styles.placeholderCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{section.title}</Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>Coming soon</Text>
                </View>
              </View>
              <Text style={styles.cardDescription}>{section.description}</Text>
            </AppCard>
          ))}
        </View>
      </SavedSectionShell>

      <InfoBanner
        title="On-device only"
        description={
          beginnerMode
            ? 'Saved phrases, summaries, scans, and local app data stay on this device in the MVP.'
            : 'Saved phrases, document summaries, grocery scans, and local app data stay on this device in the MVP and are cleared by Delete Local Data in Settings.'
        }
      />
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
  historyCard: {
    gap: Spacing.lg,
  },
  overviewTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  overviewCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  overviewTitle: {
    color: Colors.light.textPrimary,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  },
  overviewActionStack: {
    alignItems: 'flex-end',
    gap: Spacing.sm,
  },
  overviewStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statCard: {
    flexGrow: 1,
    flexBasis: 110,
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
  sectionStack: {
    gap: Spacing.md,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.pill,
  },
  chipSelected: {
    backgroundColor: Colors.light.softRed,
    borderColor: Colors.light.primary,
  },
  chipPressed: {
    transform: [{ scale: 0.98 }],
  },
  chipText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
  },
  chipTextSelected: {
    color: Colors.light.primary,
  },
  groupList: {
    gap: Spacing.xl,
  },
  phraseList: {
    gap: Spacing.md,
  },
  savedItemCard: {
    gap: Spacing.md,
  },
  placeholderGrid: {
    gap: Spacing.md,
  },
  placeholderCard: {
    gap: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  cardHeaderCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  cardTitle: {
    flex: 1,
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  cardDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  cardEyebrow: {
    color: Colors.light.primary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  addressText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 24,
    fontWeight: '600',
  },
  metaText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  savedFieldBlock: {
    gap: Spacing.xs,
  },
  badge: {
    minHeight: 28,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.softYellow,
    borderRadius: Radius.pill,
  },
  badgeText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
  },
  historyFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  historyActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  historyList: {
    gap: Spacing.md,
  },
  historyItemCard: {
    gap: Spacing.sm,
  },
  historyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  historyWarnings: {
    gap: Spacing.xs,
  },
  historyDisclaimer: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  loadingCard: {
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  helperText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  highlightCard: {
    gap: Spacing.md,
  },
});
