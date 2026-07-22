import { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { PhraseCard } from '@/components/modules/PhraseCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { MOCK_WORK_PHRASES } from '@/data/mockWorkPhrases';
import { useAiSettings } from '@/hooks/useAiSettings';
import { useAiHistory } from '@/hooks/useAiHistory';
import { useSavedPhrases } from '@/hooks/useSavedPhrases';
import { useAiUsageLimits } from '@/hooks/useAiUsageLimits';
import { useUserProfile } from '@/hooks/useUserProfile';
import {
  canUseGeminiBackend,
  isGeminiNetworkAvailable,
  generateWorkPhraseWithGemini,
} from '@/services/api/aiClient';
import { copyPhraseToClipboard } from '@/services/phraseClipboard';
import type { WorkJobType, WorkPhrase, WorkPhraseCategory } from '@/modules/work/work.types';
import { AI_USAGE_LIMIT_REACHED_MESSAGE } from '@/constants/aiUsage';

const DISCLAIMER =
  'These are sample workplace phrases. Actual wording may depend on your job, manager, and workplace situation.';
const GEMINI_CONFIRMATION_MESSAGE =
  'This will send your work phrase request to Gemini AI. Please avoid sharing sensitive workplace or personal information.';

const CATEGORY_LABELS: Record<WorkPhraseCategory, string> = {
  greetings: 'Greetings',
  instructions: 'Instructions',
  schedule: 'Schedule',
  customerService: 'Customer service',
  mistakes: 'Mistakes',
  sickLeave: 'Sick leave',
  workplaceManners: 'Workplace manners',
  jobSpecific: 'Job specific',
};

const JOB_TYPE_LABELS: Record<WorkJobType, string> = {
  general: 'General',
  conbini: 'Conbini',
  restaurant: 'Restaurant',
  warehouse: 'Warehouse',
  office: 'Office',
};

const CATEGORY_ORDER: WorkPhraseCategory[] = [
  'greetings',
  'instructions',
  'schedule',
  'customerService',
  'mistakes',
  'sickLeave',
  'workplaceManners',
  'jobSpecific',
];

const JOB_TYPE_ORDER: WorkJobType[] = ['general', 'conbini', 'restaurant', 'warehouse', 'office'];

function searchWorkPhrases(phrases: WorkPhrase[], query: string) {
  const normalizedQuery = query.trim().toLowerCase();

  if (!normalizedQuery) return phrases;

  return phrases.filter((phrase) =>
    [
      phrase.situation,
      phrase.category,
      phrase.jobType,
      phrase.politeLevel,
      phrase.japanese,
      phrase.romaji,
      phrase.englishMeaning,
      phrase.taglishMeaning ?? '',
      phrase.notes ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(normalizedQuery),
  );
}

export function WorkPhrasePracticeScreen() {
  const router = useRouter();
  const { value: aiSettings } = useAiSettings();
  const { value: userProfile } = useUserProfile();
  const { addAiHistoryItem } = useAiHistory();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<WorkPhraseCategory | 'all'>('all');
  const [selectedJobType, setSelectedJobType] = useState<WorkJobType | 'all'>('all');
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [showRomaji, setShowRomaji] = useState(false);
  const [showMeaning, setShowMeaning] = useState(false);
  const [situation, setSituation] = useState('asking for help politely');
  const [jobType, setJobType] = useState<WorkJobType>('general');
  const [tone, setTone] = useState<'polite' | 'casual' | 'workplace'>('polite');
  const [languageMode, setLanguageMode] = useState<'english' | 'taglish'>('english');
  const [geminiResult, setGeminiResult] = useState<{
    japanesePhrase: string;
    romaji: string;
    englishMeaning: string;
    taglishMeaning?: string;
    usageNotes: string[];
    alternativePhrases: string[];
    managerMaySay: string[];
    suggestedReplies: string[];
    warnings: string[];
    disclaimer: string;
  } | null>(null);
  const [analysisSource, setAnalysisSource] = useState<'mock' | 'gemini'>('mock');
  const [status, setStatus] = useState<'idle' | 'geminiLoading'>('idle');
  const [copiedPhraseId, setCopiedPhraseId] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const [mockError, setMockError] = useState<string | null>(null);
  const [geminiError, setGeminiError] = useState<string | null>(null);
  const {
    isSaving: isSavingPhrase,
    error: savedPhraseError,
    isPhraseSaved,
    toggleSavedPhrase,
  } = useSavedPhrases();
  const { canUseTextAi, incrementTextUsage, getRemainingTextRequests } =
    useAiUsageLimits();
  const beginnerMode = userProfile?.beginnerMode ?? true;
  const realAiEnabled = aiSettings.realAiEnabled;
  const requireConfirmationBeforeSending = aiSettings.requireConfirmationBeforeSending;
  const geminiBackendAvailable = canUseGeminiBackend();

  const filteredPhrases = useMemo(() => {
    return searchWorkPhrases(MOCK_WORK_PHRASES, query).filter((phrase) => {
      const categoryMatches = selectedCategory === 'all' || phrase.category === selectedCategory;
      const jobTypeMatches = selectedJobType === 'all' || phrase.jobType === selectedJobType;

      return categoryMatches && jobTypeMatches;
    });
  }, [query, selectedCategory, selectedJobType]);

  const practicePhrase = filteredPhrases[practiceIndex % Math.max(filteredPhrases.length, 1)];
  const activePracticePhrase =
    analysisSource === 'gemini' && geminiResult
      ? {
          id: 'gemini-work-practice',
          situation: situation.trim() || 'Work phrase practice',
          japanese: geminiResult.japanesePhrase,
          romaji: geminiResult.romaji,
          englishMeaning: geminiResult.englishMeaning,
          taglishMeaning: geminiResult.taglishMeaning,
          notes: [geminiResult.usageNotes.join(' '), geminiResult.alternativePhrases.join(' ')].filter(Boolean).join(' ') || undefined,
        }
      : practicePhrase;

  const handleCopyPhrase = async (phrase: WorkPhrase) => {
    const didCopy = await copyPhraseToClipboard(phrase.japanese);

    setCopiedPhraseId(phrase.id);
    setCopyMessage(
      didCopy
        ? 'Japanese phrase copied.'
        : 'Select the Japanese phrase text above to copy it on this device.',
    );
  };

  const handleGenerateGemini = async () => {
    if (!realAiEnabled || !geminiBackendAvailable) {
      setGeminiError('Gemini AI is not enabled in settings or not configured in this build yet.');
      return;
    }

    if (!canUseTextAi()) {
      setGeminiError(AI_USAGE_LIMIT_REACHED_MESSAGE);
      return;
    }

    const trimmedSituation = situation.trim();
    if (!trimmedSituation) {
      setGeminiError('Enter a situation first.');
      return;
    }

    setGeminiError(null);
    setMockError(null);

    if (requireConfirmationBeforeSending) {
      const confirmed = await confirmGeminiSend();
      if (!confirmed) return;
    }

    if (!(await isGeminiNetworkAvailable())) {
      setGeminiError('You appear to be offline. Please reconnect and try again, or use mock mode.');
      return;
    }

    setStatus('geminiLoading');

    try {
      const result = await generateWorkPhraseWithGemini({
        situation: trimmedSituation,
        jobType,
        tone,
        languageMode,
      });

      setGeminiResult(result);
      setAnalysisSource('gemini');
      setShowRomaji(false);
      setShowMeaning(false);
      const usageUpdated = await incrementTextUsage();
      if (!usageUpdated) {
        setGeminiError('Gemini AI usage could not be updated. Please try again.');
      }
      void addAiHistoryItem({
        sourceModule: 'work',
        resultSource: 'geminiText',
        title: `Work phrase: ${trimmedSituation}`,
        inputPreview: `${trimmedSituation} ${jobType} ${tone}`.trim().slice(0, 120),
        resultPreview: result.englishMeaning.slice(0, 160),
        warnings: result.warnings.slice(0, 3),
        disclaimer: result.disclaimer,
      });
      setStatus('idle');
    } catch (caughtError) {
      setStatus('idle');
      setGeminiError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Gemini AI could not generate a work phrase right now.',
      );
    }
  };

  function confirmGeminiSend() {
    return new Promise<boolean>((resolve) => {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.confirm === 'function') {
        resolve(window.confirm(GEMINI_CONFIRMATION_MESSAGE));
        return;
      }

      Alert.alert(
        'Send work phrase request to Gemini AI?',
        GEMINI_CONFIRMATION_MESSAGE,
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => resolve(false),
          },
          {
            text: 'Send',
            style: 'default',
            onPress: () => resolve(true),
          },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
  }

  const handleKnowThis = () => {
    if (analysisSource === 'gemini') {
      setAnalysisSource('mock');
      setShowRomaji(false);
      setShowMeaning(false);
      return;
    }

    if (filteredPhrases.length <= 1) {
      setShowRomaji(false);
      setShowMeaning(false);
      return;
    }

    setPracticeIndex((current) => (current + 1) % filteredPhrases.length);
    setShowRomaji(false);
    setShowMeaning(false);
  };

  const handlePracticeAgain = () => {
    setShowRomaji(false);
    setShowMeaning(false);
  };

  const toSavedPhraseInput = (phrase: WorkPhrase) => ({
    sourceModule: 'work' as const,
    resultSource: 'mock' as const,
    situation: phrase.situation,
    category: CATEGORY_LABELS[phrase.category],
    japanese: phrase.japanese,
    romaji: phrase.romaji,
    englishMeaning: phrase.englishMeaning,
    taglishMeaning: phrase.taglishMeaning,
    notes: phrase.notes,
  });

  const savedGeminiPhraseInput = geminiResult
    ? {
        sourceModule: 'work' as const,
        resultSource: 'geminiText' as const,
        situation: situation.trim() || 'work phrase practice',
        category: 'Gemini AI result',
        japanese: geminiResult.japanesePhrase,
        romaji: geminiResult.romaji,
        englishMeaning: geminiResult.englishMeaning,
        taglishMeaning: geminiResult.taglishMeaning,
        notes: [...geminiResult.usageNotes, ...geminiResult.alternativePhrases, ...geminiResult.managerMaySay]
          .filter(Boolean)
          .join(' '),
      }
    : null;

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Work Phrase Practice
        </Text>
        <Text style={styles.screenSubtitle}>
          {beginnerMode
            ? 'Practice useful Japanese for part-time jobs, shifts, customers, and coworkers.'
            : 'Practice useful Japanese for part-time jobs, shifts, customers, and coworkers.'}
        </Text>
      </View>

      <InfoBanner
        variant="warning"
        title="Workplace wording note"
        description={
          beginnerMode
            ? 'These are sample workplace phrases. Keep the simplest useful wording first.'
            : DISCLAIMER
        }
      />

      {copyMessage ? <InfoBanner title="Copy helper" description={copyMessage} /> : null}
      {mockError ? <InfoBanner variant="danger" title="Mock result problem" description={mockError} /> : null}
      {geminiError ? <InfoBanner variant="danger" title="Gemini AI problem" description={geminiError} /> : null}

      {savedPhraseError ? (
        <InfoBanner variant="danger" title="Saved phrase problem" description={savedPhraseError} />
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title="Generate with Gemini"
          description={
            beginnerMode
              ? 'Mock mode stays the default. Use Gemini only when you want extra help.'
              : 'Mock mode stays the default. You can optionally send a work phrase request to Gemini after confirmation.'
          }
        />
        {realAiEnabled ? (
          <AppCard style={styles.formCard}>
            <AppTextInput
              label="Situation"
              value={situation}
              placeholder="Example: asking to switch shifts"
              autoCapitalize="none"
              onChangeText={setSituation}
            />
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Job type</Text>
              <View style={styles.chipGrid}>
                {JOB_TYPE_ORDER.map((item) => {
                  const isSelected = jobType === item;
                  return (
                    <Pressable
                      key={item}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => setJobType(item)}
                      style={({ pressed }) => [
                        styles.chip,
                        isSelected && styles.chipSelected,
                        pressed && styles.chipPressed,
                      ]}>
                      <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                        {JOB_TYPE_LABELS[item]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Tone</Text>
              <View style={styles.chipGrid}>
                {(['polite', 'casual', 'workplace'] as const).map((item) => {
                  const isSelected = tone === item;
                  return (
                    <Pressable
                      key={item}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => setTone(item)}
                      style={({ pressed }) => [
                        styles.chip,
                        isSelected && styles.chipSelected,
                        pressed && styles.chipPressed,
                      ]}>
                      <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                        {item === 'polite' ? 'Polite' : item === 'casual' ? 'Casual' : 'Workplace'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Meaning language</Text>
              <View style={styles.chipGrid}>
                {(['english', 'taglish'] as const).map((item) => {
                  const isSelected = languageMode === item;
                  return (
                    <Pressable
                      key={item}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => setLanguageMode(item)}
                      style={({ pressed }) => [
                        styles.chip,
                        isSelected && styles.chipSelected,
                        pressed && styles.chipPressed,
                      ]}>
                      <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                        {item === 'english' ? 'English' : 'Taglish'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <AppButton
              fullWidth
              variant="outline"
              accessibilityHint="Sends the work phrase request to Gemini AI after confirmation"
              onPress={() => void handleGenerateGemini()}>
              {status === 'geminiLoading' ? 'Sending to Gemini…' : 'Use Gemini AI'}
            </AppButton>
            <Text style={styles.usageText}>
              Gemini text requests left today: {getRemainingTextRequests()}
            </Text>
          </AppCard>
        ) : (
          <InfoBanner
            title="Gemini AI is off"
            description="Turn on Gemini AI in Settings to use the online helper. Mock mode stays the default."
          />
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Practice mode"
          description={
            beginnerMode
              ? 'No speech or audio yet. Reveal the help when you need it.'
              : 'No speech or audio yet — just reveal the help when you need it.'
          }
        />
        {activePracticePhrase ? (
          <AppCard style={styles.practiceCard}>
            <View style={styles.practiceHeader}>
              <Text style={styles.cardEyebrow}>
                {analysisSource === 'gemini'
                  ? 'Gemini AI result'
                  : `${CATEGORY_LABELS[practicePhrase.category]} • ${JOB_TYPE_LABELS[practicePhrase.jobType]}`}
              </Text>
              <Text style={styles.cardTitle}>{activePracticePhrase.situation}</Text>
            </View>
            <Text selectable style={styles.practiceJapanese}>
              {activePracticePhrase.japanese}
            </Text>
            {showRomaji ? (
              <Text selectable style={styles.cardDescription}>
                {activePracticePhrase.romaji}
              </Text>
            ) : null}
            {showMeaning ? (
              <View style={styles.practiceMeaning}>
                <Text style={styles.cardDescription}>{activePracticePhrase.englishMeaning}</Text>
                {activePracticePhrase.taglishMeaning ? (
                  <Text style={styles.cardDescription}>{activePracticePhrase.taglishMeaning}</Text>
                ) : null}
              </View>
            ) : null}
            <View style={styles.actionRow}>
              <AppButton
                variant="outline"
                accessibilityHint="Shows or hides the romaji pronunciation"
                onPress={() => setShowRomaji((current) => !current)}
                style={styles.actionButton}>
                {showRomaji ? 'Hide romaji' : 'Show romaji'}
              </AppButton>
              <AppButton
                variant="outline"
                accessibilityHint="Shows or hides the phrase meaning"
                onPress={() => setShowMeaning((current) => !current)}
                style={styles.actionButton}>
                {showMeaning ? 'Hide meaning' : 'Show meaning'}
              </AppButton>
            </View>
            <View style={styles.actionRow}>
              <AppButton
                accessibilityHint="Moves to the next practice phrase"
                onPress={handleKnowThis}
                style={styles.actionButton}>
                I know this
              </AppButton>
              <AppButton
                variant="secondary"
                accessibilityHint="Resets this practice phrase"
                onPress={handlePracticeAgain}
                style={styles.actionButton}>
                Practice again
              </AppButton>
            </View>
            {analysisSource === 'gemini' && geminiResult ? (
              <View style={styles.practiceNotes}>
                <Text style={styles.cardEyebrow}>Usage notes</Text>
                {geminiResult.usageNotes.map((note) => (
                  <Text key={note} selectable style={styles.cardDescription}>
                    {note}
                  </Text>
                ))}
              </View>
            ) : null}
          </AppCard>
        ) : (
          <EmptyState
            title="No phrase available for practice."
            description="Try clearing a filter or search word."
          />
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader
          title={analysisSource === 'gemini' ? 'Gemini AI result' : 'Mock result'}
          description={
            analysisSource === 'gemini'
              ? 'This came from Gemini after confirmation.'
              : beginnerMode
                ? 'Keep the default filters simple, or narrow things down when you want.'
                : 'Filter by workplace situation or job type.'
          }
        />
        {analysisSource === 'gemini' && geminiResult ? (
          <PhraseCard
            title={situation.trim() || 'Work phrase'}
            categoryLabel={`${JOB_TYPE_LABELS[jobType]} • ${tone}`}
            japanese={geminiResult.japanesePhrase}
            romaji={geminiResult.romaji}
            englishMeaning={geminiResult.englishMeaning}
            taglishMeaning={geminiResult.taglishMeaning}
            notes={[...geminiResult.usageNotes, ...geminiResult.alternativePhrases, ...geminiResult.managerMaySay].join(' ')}
            badgeLabel="Gemini AI"
            isCopied={copiedPhraseId === 'gemini'}
            isSaved={savedGeminiPhraseInput ? isPhraseSaved(savedGeminiPhraseInput) : false}
            onCopy={async () => {
              const didCopy = await copyPhraseToClipboard(geminiResult.japanesePhrase);
              setCopiedPhraseId('gemini');
              setCopyMessage(
                didCopy
                  ? 'Japanese phrase copied.'
                  : 'Select the Japanese phrase text above to copy it on this device.',
              );
            }}
            onToggleSave={savedGeminiPhraseInput ? () => void toggleSavedPhrase(savedGeminiPhraseInput) : undefined}
            saveLabel={isSavingPhrase ? 'Saving…' : 'Save phrase'}
            unsaveLabel={isSavingPhrase ? 'Updating…' : 'Remove saved'}
            sourceModuleLabel="Work"
          />
        ) : null}
        <AppTextInput
          label="Search phrase"
          value={query}
          placeholder="Example: shift, mistake, conbini, schedule"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(value) => {
            setQuery(value);
            setPracticeIndex(0);
          }}
        />

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Category</Text>
          <View style={styles.chipGrid}>
            <FilterChip
              label="All"
              selected={selectedCategory === 'all'}
              onPress={() => {
                setSelectedCategory('all');
                setPracticeIndex(0);
              }}
            />
            {CATEGORY_ORDER.map((category) => (
              <FilterChip
                key={category}
                label={CATEGORY_LABELS[category]}
                selected={selectedCategory === category}
                onPress={() => {
                  setSelectedCategory(category);
                  setPracticeIndex(0);
                }}
              />
            ))}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Job type</Text>
          <View style={styles.chipGrid}>
            <FilterChip
              label="All"
              selected={selectedJobType === 'all'}
              onPress={() => {
                setSelectedJobType('all');
                setPracticeIndex(0);
              }}
            />
            {JOB_TYPE_ORDER.map((jobType) => (
              <FilterChip
                key={jobType}
                label={JOB_TYPE_LABELS[jobType]}
                selected={selectedJobType === jobType}
                onPress={() => {
                  setSelectedJobType(jobType);
                  setPracticeIndex(0);
                }}
              />
            ))}
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Phrase cards"
          description={
            beginnerMode
              ? `${filteredPhrases.length} useful phrase${filteredPhrases.length === 1 ? '' : 's'}`
              : `${filteredPhrases.length} work phrase${filteredPhrases.length === 1 ? '' : 's'} shown`
          }
        />
        {filteredPhrases.length === 0 ? (
          <EmptyState
            title="No matching work phrase found."
            description="Try a simpler word like shift, help, mistake, customer, or sick."
          />
        ) : (
          <View style={styles.phraseList}>
            {filteredPhrases.map((phrase) => (
              <PhraseCard
                key={phrase.id}
                title={phrase.situation}
                categoryLabel={`${CATEGORY_LABELS[phrase.category]} • ${JOB_TYPE_LABELS[phrase.jobType]} • ${phrase.politeLevel}`}
                japanese={phrase.japanese}
                romaji={phrase.romaji}
                englishMeaning={phrase.englishMeaning}
                taglishMeaning={phrase.taglishMeaning}
                notes={phrase.notes}
                isCopied={copiedPhraseId === phrase.id}
                isSaved={isPhraseSaved(toSavedPhraseInput(phrase))}
                onCopy={() => void handleCopyPhrase(phrase)}
                onToggleSave={() => void toggleSavedPhrase(toSavedPhraseInput(phrase))}
                saveLabel={isSavingPhrase ? 'Saving…' : 'Save phrase'}
                unsaveLabel={isSavingPhrase ? 'Updating…' : 'Remove saved'}
                sourceModuleLabel="Work"
              />
            ))}
          </View>
        )}
      </View>

      <InfoBanner
        title="Saved phrases"
        description="Saved work phrases are available anytime from the Saved tab."
      />

      <AppButton
        fullWidth
        variant="outline"
        accessibilityHint="Returns to the Tools screen"
        onPress={() => router.push('/tools' as Href)}>
        Back to Tools
      </AppButton>
    </ScreenContainer>
  );
}

function FilterChip({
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
  formCard: {
    gap: Spacing.lg,
  },
  practiceCard: {
    gap: Spacing.lg,
  },
  practiceHeader: {
    gap: Spacing.xs,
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
    fontWeight: '700',
  },
  cardDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  usageText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    marginTop: Spacing.xs,
  },
  practiceJapanese: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xl,
    lineHeight: 32,
    fontWeight: '700',
  },
  practiceMeaning: {
    gap: Spacing.xs,
  },
  practiceNotes: {
    gap: Spacing.sm,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  actionButton: {
    flexGrow: 1,
  },
  fieldGroup: {
    gap: Spacing.sm,
  },
  fieldLabel: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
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
  phraseList: {
    gap: Spacing.md,
  },
});
