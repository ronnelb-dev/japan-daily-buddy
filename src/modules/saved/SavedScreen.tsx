import { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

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
import { useStoredState } from '@/hooks/useStoredState';
import type { DocumentLanguageMode, DocumentType } from '@/modules/document/document.types';
import type { GroceryConcern, GroceryLanguageMode } from '@/modules/grocery/grocery.types';
import { copyPhraseToClipboard } from '@/services/phraseClipboard';
import type { SavedPhrase, SavedPhraseSourceModule } from '@/types/savedPhrase';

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
  vegetarian: 'Vegetarian concern',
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

export function SavedScreen() {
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
  const { value: storedAddress, error: savedAddressError } = useStoredState<unknown>(
    STORAGE_KEYS.SAVED_ADDRESS,
    null,
  );
  const [query, setQuery] = useState('');
  const [selectedSource, setSelectedSource] = useState<SavedPhraseSourceModule | 'all'>('all');
  const [copiedPhraseId, setCopiedPhraseId] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const savedAddress = normalizeSavedAddress(storedAddress);

  const filteredPhrases = useMemo(() => {
    return savedPhrases.filter((phrase) => {
      const sourceMatches = selectedSource === 'all' || phrase.sourceModule === selectedSource;
      return sourceMatches && phraseMatchesQuery(phrase, query);
    });
  }, [query, savedPhrases, selectedSource]);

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

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent}>
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Saved
        </Text>
        <Text style={styles.screenSubtitle}>
          Reuse useful Japanese phrases without hunting for them again.
        </Text>
      </View>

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

      {savedAddressError ? (
        <InfoBanner
          variant="warning"
          title="Saved address problem"
          description="Saved address data could not be loaded right now."
        />
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title="Saved phrases"
          description={`${filteredPhrases.length} of ${savedPhrases.length} saved phrase${savedPhrases.length === 1 ? '' : 's'} shown`}
        />

        <AppTextInput
          label="Search saved phrases"
          value={query}
          placeholder="Example: fever, train, work, arigatou"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setQuery}
        />

        <View style={styles.chipGrid}>
          <SourceChip
            label="All"
            selected={selectedSource === 'all'}
            onPress={() => setSelectedSource('all')}
          />
          {SOURCE_ORDER.map((sourceModule) => (
            <SourceChip
              key={sourceModule}
              label={SOURCE_LABELS[sourceModule]}
              selected={selectedSource === sourceModule}
              onPress={() => setSelectedSource(sourceModule)}
            />
          ))}
        </View>

        {isLoading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Loading saved phrases…</Text>
          </View>
        ) : null}

        {!isLoading && savedPhrases.length === 0 ? (
          <EmptyState
            title="No saved phrases yet. Save useful Japanese phrases so you can find them quickly later."
            description="Clinic, Conversation, and Work phrase cards can be saved here."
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
                <View key={sourceModule} style={styles.section}>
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
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Saved document summaries"
          description={`${savedDocumentSummaries.length} saved summar${savedDocumentSummaries.length === 1 ? 'y' : 'ies'}`}
        />
        {isLoadingDocumentSummaries ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Loading saved document summaries…</Text>
          </View>
        ) : null}

        {!isLoadingDocumentSummaries && savedDocumentSummaries.length > 0 ? (
          <View style={styles.placeholderGrid}>
            {savedDocumentSummaries.map((summary) => (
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
                <Text style={styles.cardEyebrow}>Input preview</Text>
                <Text style={styles.cardDescription}>{summary.inputPreview}</Text>
                <Text style={styles.cardEyebrow}>Simple summary</Text>
                <Text style={styles.cardDescription}>{summary.simpleSummary}</Text>
                <Text style={styles.cardEyebrow}>Suggested action</Text>
                <Text style={styles.cardDescription}>{summary.suggestedAction}</Text>
                {summary.warnings.length > 0 ? (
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
        ) : null}

        {!isLoadingDocumentSummaries && savedDocumentSummaries.length === 0 ? (
          <EmptyState
            title="No saved document summaries yet. Save important Japanese document explanations so you can review them later."
            description="Document Helper summaries stay on this device for the MVP."
          />
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Saved address"
          description="Quick access for forms, deliveries, and registrations."
        />
        {savedAddress ? (
          <AppCard style={styles.savedItemCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Japanese address</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>Saved</Text>
              </View>
            </View>
            <Text selectable style={styles.addressText}>
              {savedAddress.formattedJapanese}
            </Text>
            {savedAddress.formattedEnglish ? (
              <Text selectable style={styles.cardDescription}>
                {savedAddress.formattedEnglish}
              </Text>
            ) : null}
            <AppButton
              variant="outline"
              accessibilityHint="Copies the saved Japanese address"
              onPress={() => void handleCopyAddress()}>
              Copy address
            </AppButton>
          </AppCard>
        ) : (
          <AppCard style={styles.savedItemCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Address Formatter</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>Coming soon</Text>
              </View>
            </View>
            <Text style={styles.cardDescription}>
              Saved addresses will appear here after the Address Formatter module is built.
            </Text>
          </AppCard>
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Saved grocery scans"
          description={`${savedGroceryScans.length} saved grocery scan${savedGroceryScans.length === 1 ? '' : 's'}`}
        />
        {isLoadingGroceryScans ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Loading saved grocery scans…</Text>
          </View>
        ) : null}

        {!isLoadingGroceryScans && savedGroceryScans.length > 0 ? (
          <View style={styles.placeholderGrid}>
            {savedGroceryScans.map((scan) => (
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
                <Text style={styles.cardEyebrow}>Input preview</Text>
                <Text style={styles.cardDescription}>{scan.inputPreview}</Text>
                <Text style={styles.cardEyebrow}>Simple explanation</Text>
                <Text style={styles.cardDescription}>{scan.simpleExplanation}</Text>
                <Text style={styles.cardEyebrow}>Ingredients</Text>
                <Text style={styles.cardDescription}>{scan.ingredientsSummary}</Text>
                {scan.allergenWarnings.length > 0 ? (
                  <>
                    <Text style={styles.cardEyebrow}>Allergy warnings</Text>
                    {scan.allergenWarnings.slice(0, 2).map((warning) => (
                      <Text key={warning} style={styles.cardDescription}>
                        • {warning}
                      </Text>
                    ))}
                  </>
                ) : null}
                {scan.dietaryWarnings.length > 0 ? (
                  <>
                    <Text style={styles.cardEyebrow}>Dietary warnings</Text>
                    {scan.dietaryWarnings.slice(0, 2).map((warning) => (
                      <Text key={warning} style={styles.cardDescription}>
                        • {warning}
                      </Text>
                    ))}
                  </>
                ) : null}
                {scan.concerns.length > 0 ? (
                  <>
                    <Text style={styles.cardEyebrow}>Selected concerns</Text>
                    <Text style={styles.cardDescription}>
                      {scan.concerns.map((concern) => GROCERY_CONCERN_LABELS[concern]).join(', ')}
                    </Text>
                  </>
                ) : null}
                <Text style={styles.cardEyebrow}>Expiration / storage</Text>
                <Text style={styles.cardDescription}>
                  {scan.expirationInfo} {scan.storageInfo}
                </Text>
                <Text style={styles.cardEyebrow}>Cooking instructions</Text>
                <Text style={styles.cardDescription}>{scan.cookingInstructions}</Text>
                <Text style={styles.cardEyebrow}>Suggested action</Text>
                <Text style={styles.cardDescription}>{scan.suggestedAction}</Text>
                <Text style={styles.cardEyebrow}>Disclaimer</Text>
                <Text style={styles.cardDescription}>{scan.disclaimer}</Text>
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
        ) : null}

        {!isLoadingGroceryScans && savedGroceryScans.length === 0 ? (
          <EmptyState
            title="No saved grocery scans yet. Save food label explanations so you can check them again later."
            description="Grocery Label Scanner results stay on this device for the MVP."
          />
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Future saved items"
          description="These areas are placeholders for later MVP modules."
        />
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
      </View>

      <InfoBanner
        title="On-device only"
        description="Saved phrases, document summaries, grocery scans, and local app data stay on this device in the MVP and are cleared by Delete Local Data in Settings."
      />
    </ScreenContainer>
  );
}

function SourceChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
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
  section: {
    gap: Spacing.md,
  },
  groupList: {
    gap: Spacing.xl,
  },
  phraseList: {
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
});
