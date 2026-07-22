import { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { PhraseCard } from '@/components/modules/PhraseCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { MOCK_CLINIC_PHRASES } from '@/data/mockClinicPhrases';
import { useAiSettings } from '@/hooks/useAiSettings';
import { useAiHistory } from '@/hooks/useAiHistory';
import { useSavedPhrases } from '@/hooks/useSavedPhrases';
import { useAiUsageLimits } from '@/hooks/useAiUsageLimits';
import { useUserProfile } from '@/hooks/useUserProfile';
import type { ClinicPhrase, ClinicPhraseCategory } from '@/modules/clinic/clinic.types';
import {
  canUseGeminiBackend,
  isGeminiNetworkAvailable,
  generateClinicPhraseWithGemini,
} from '@/services/api/aiClient';
import { mockGenerateClinicPhrase, mockSearchClinicPhrases } from '@/services/mockAi';
import { copyPhraseToClipboard } from '@/services/phraseClipboard';
import { AI_USAGE_LIMIT_REACHED_MESSAGE } from '@/constants/aiUsage';

const DISCLAIMER =
  'This is only a language guide and not medical advice. For urgent or serious symptoms, call emergency services or visit a medical professional.';
const GEMINI_CONFIRMATION_MESSAGE =
  'This will send your clinic phrase request to Gemini AI. Please avoid sharing sensitive medical information unless you are comfortable.';

const CATEGORY_LABELS: Record<ClinicPhraseCategory, string> = {
  symptoms: 'Symptoms',
  appointment: 'Appointment',
  medicine: 'Medicine',
  insurance: 'Insurance',
  emergency: 'Emergency',
  generalHelp: 'General help',
};

const CATEGORY_ORDER: ClinicPhraseCategory[] = [
  'symptoms',
  'appointment',
  'medicine',
  'insurance',
  'emergency',
  'generalHelp',
];

export function ClinicScreen() {
  const router = useRouter();
  const { value: aiSettings } = useAiSettings();
  const { value: userProfile } = useUserProfile();
  const { addAiHistoryItem } = useAiHistory();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ClinicPhraseCategory | 'all'>('all');
  const [selectedSituationId, setSelectedSituationId] = useState(MOCK_CLINIC_PHRASES[0]?.id ?? '');
  const [situation, setSituation] = useState(MOCK_CLINIC_PHRASES[0]?.situation ?? '');
  const [symptoms, setSymptoms] = useState('fever and sore throat');
  const [languageMode, setLanguageMode] = useState<'english' | 'taglish'>('english');
  const [urgencyLevel, setUrgencyLevel] = useState<'normal' | 'urgent' | 'emergency'>('normal');
  const [geminiResult, setGeminiResult] = useState<{
    japanesePhrase: string;
    romaji: string;
    englishMeaning: string;
    taglishMeaning?: string;
    doctorMayAsk: string[];
    suggestedReplies: string[];
    usageNotes: string[];
    warnings: string[];
    disclaimer: string;
  } | null>(null);
  const [analysisSource, setAnalysisSource] = useState<'mock' | 'gemini'>('mock');
  const [copiedPhraseId, setCopiedPhraseId] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const [mockError, setMockError] = useState<string | null>(null);
  const [geminiError, setGeminiError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'geminiLoading'>('idle');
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
  const generatedPhrase = mockGenerateClinicPhrase({ situation: selectedSituationId }).phrase;
  const searchResults = useMemo(() => {
    return mockSearchClinicPhrases(query).filter((phrase) => {
      return selectedCategory === 'all' || phrase.category === selectedCategory;
    });
  }, [query, selectedCategory]);

  const handleCopyPhrase = async (phrase: ClinicPhrase) => {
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
    const trimmedSymptoms = symptoms.trim();

    if (!trimmedSituation || !trimmedSymptoms) {
      setGeminiError('Enter both a situation and symptoms first.');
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
      const result = await generateClinicPhraseWithGemini({
        situation: trimmedSituation,
        symptoms: trimmedSymptoms,
        languageMode,
        urgencyLevel,
      });

      setGeminiResult(result);
      setAnalysisSource('gemini');
      const usageUpdated = await incrementTextUsage();
      if (!usageUpdated) {
        setGeminiError('Gemini AI usage could not be updated. Please try again.');
      }
      void addAiHistoryItem({
        sourceModule: 'clinic',
        resultSource: 'geminiText',
        title: `Clinic helper: ${trimmedSituation}`,
        inputPreview: `${trimmedSituation} ${trimmedSymptoms}`.trim().slice(0, 120),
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
          : 'Gemini AI could not generate a clinic phrase right now.',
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
        'Send clinic phrase request to Gemini AI?',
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

  const toSavedPhraseInput = (phrase: ClinicPhrase) => ({
    sourceModule: 'clinic' as const,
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
        sourceModule: 'clinic' as const,
        resultSource: 'geminiText' as const,
        situation: situation.trim() || 'clinic visit',
        category: 'Gemini AI result',
        japanese: geminiResult.japanesePhrase,
        romaji: geminiResult.romaji,
        englishMeaning: geminiResult.englishMeaning,
        taglishMeaning: geminiResult.taglishMeaning,
        notes: geminiResult.usageNotes.join(' '),
      }
    : null;
  const activeSuggestedReplies =
    analysisSource === 'gemini' ? geminiResult?.suggestedReplies ?? [] : [];
  const activeDoctorQuestions = analysisSource === 'gemini' ? geminiResult?.doctorMayAsk ?? [] : [];
  const showEmergencyWarning = urgencyLevel === 'emergency' || (analysisSource === 'gemini' && geminiResult?.warnings.some((warning) => warning.toLowerCase().includes('emergency')));

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Clinic Helper
        </Text>
        <Text style={styles.screenSubtitle}>
          {beginnerMode
            ? 'Quick Japanese phrases for clinic visits.'
            : 'Quick Japanese phrases for clinic visits, with romaji and English/Taglish meaning.'}
        </Text>
      </View>

      <InfoBanner
        variant="warning"
        title={beginnerMode ? 'Language guide only' : 'Language guide only'}
        description={
          beginnerMode
            ? 'Use these phrases for simple clinic communication. For urgent symptoms, get medical help right away.'
            : DISCLAIMER
        }
      />

      {copyMessage ? <InfoBanner title="Copy helper" description={copyMessage} /> : null}
      {mockError ? <InfoBanner variant="danger" title="Mock result problem" description={mockError} /> : null}
      {geminiError ? <InfoBanner variant="danger" title="Gemini AI problem" description={geminiError} /> : null}
      {showEmergencyWarning ? (
        <InfoBanner
          variant="warning"
          title="Emergency symptoms"
          description="If this is urgent or serious, seek emergency help right away or visit a medical professional."
        />
      ) : null}

      {savedPhraseError ? (
        <InfoBanner variant="danger" title="Saved phrase problem" description={savedPhraseError} />
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title="Choose a situation"
          description={
            beginnerMode
              ? 'Tap a common clinic situation to preview a simple mock phrase.'
              : 'Tap a common clinic situation to preview a mock phrase.'
          }
        />
        <View style={styles.situationGrid}>
          {MOCK_CLINIC_PHRASES.map((phrase) => {
            const isSelected = phrase.id === selectedSituationId;

            return (
              <Pressable
                key={phrase.id}
                accessibilityRole="button"
                accessibilityLabel={phrase.situation}
                accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    setSelectedSituationId(phrase.id);
                    setSituation(phrase.situation);
                    setAnalysisSource('mock');
                    setMockError(null);
                    setCopyMessage(null);
                    setQuery('');
                  }}
                style={({ pressed }) => [
                  styles.situationCard,
                  isSelected && styles.situationCardSelected,
                  pressed && styles.situationCardPressed,
                ]}>
                <Text style={[styles.situationTitle, isSelected && styles.situationTitleSelected]}>
                  {phrase.situation}
                </Text>
                <Text style={styles.situationCategory}>{CATEGORY_LABELS[phrase.category]}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title={analysisSource === 'gemini' ? 'Gemini AI result' : 'Mock result'}
          description={
            analysisSource === 'gemini'
              ? 'This came from Gemini after confirmation.'
              : beginnerMode
                ? 'Prepared locally and ready for a calmer AI replacement later.'
                : 'Prepared now so real AI can replace this mock response later.'
          }
        />
        {analysisSource === 'gemini' && geminiResult ? (
          <PhraseCard
            title={situation.trim() || 'Clinic help'}
            categoryLabel={`Clinic • ${urgencyLevel}`}
            japanese={geminiResult.japanesePhrase}
            romaji={geminiResult.romaji}
            englishMeaning={geminiResult.englishMeaning}
            taglishMeaning={geminiResult.taglishMeaning}
            notes={geminiResult.usageNotes.join(' ')}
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
            sourceModuleLabel="Clinic"
          />
        ) : (
          <PhraseCard
            title={generatedPhrase.situation}
            categoryLabel={CATEGORY_LABELS[generatedPhrase.category]}
            japanese={generatedPhrase.japanese}
            romaji={generatedPhrase.romaji}
            englishMeaning={generatedPhrase.englishMeaning}
            taglishMeaning={generatedPhrase.taglishMeaning}
            notes={generatedPhrase.notes}
            isCopied={copiedPhraseId === generatedPhrase.id}
            isSaved={isPhraseSaved(toSavedPhraseInput(generatedPhrase))}
            onCopy={() => void handleCopyPhrase(generatedPhrase)}
            onToggleSave={() => void toggleSavedPhrase(toSavedPhraseInput(generatedPhrase))}
            saveLabel={isSavingPhrase ? 'Saving…' : 'Save phrase'}
            unsaveLabel={isSavingPhrase ? 'Updating…' : 'Remove saved'}
            sourceModuleLabel="Clinic"
          />
        )}
        <AppCard style={styles.replyCard}>
          <Text style={styles.cardTitle}>Suggested replies</Text>
          {analysisSource === 'gemini' ? (
            activeSuggestedReplies.map((reply) => (
              <Text key={reply} selectable style={styles.replyText}>
                {reply}
              </Text>
            ))
          ) : (
            <Text selectable style={styles.replyText}>
              {generatedPhrase.notes ?? 'Pick a situation or use Gemini AI to generate more guidance.'}
            </Text>
          )}
          {analysisSource === 'gemini' && activeDoctorQuestions.length ? (
            <View style={styles.noteBlock}>
              <Text style={styles.cardTitle}>Doctor may ask</Text>
              {activeDoctorQuestions.map((item) => (
                <Text key={item} selectable style={styles.replyText}>
                  {item}
                </Text>
              ))}
            </View>
          ) : null}
        </AppCard>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Search all phrases"
          description={
            beginnerMode
              ? 'Filter by symptom, medicine, insurance, appointment, or help.'
              : 'Filter by symptom, medicine, insurance, appointment, or help.'
          }
        />
        <AppTextInput
          label="Search phrase"
          value={query}
          placeholder="Example: fever, insurance, appointment"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setQuery}
        />
        <View style={styles.categoryGrid}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: selectedCategory === 'all' }}
            onPress={() => setSelectedCategory('all')}
            style={({ pressed }) => [
              styles.categoryChip,
              selectedCategory === 'all' && styles.categoryChipSelected,
              pressed && styles.categoryChipPressed,
            ]}>
            <Text style={[styles.categoryChipText, selectedCategory === 'all' && styles.categoryChipTextSelected]}>
              All
            </Text>
          </Pressable>
          {CATEGORY_ORDER.map((category) => {
            const isSelected = selectedCategory === category;

            return (
              <Pressable
                key={category}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => setSelectedCategory(category)}
                style={({ pressed }) => [
                  styles.categoryChip,
                  isSelected && styles.categoryChipSelected,
                  pressed && styles.categoryChipPressed,
                ]}>
                <Text style={[styles.categoryChipText, isSelected && styles.categoryChipTextSelected]}>
                  {CATEGORY_LABELS[category]}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Symptoms</Text>
          <AppTextInput
            label="What symptoms are you having?"
            value={symptoms}
            placeholder="Example: fever, sore throat, cough"
            multiline
            onChangeText={setSymptoms}
          />
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Meaning language</Text>
          <View style={styles.categoryGrid}>
            {(['english', 'taglish'] as const).map((item) => {
              const isSelected = languageMode === item;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setLanguageMode(item)}
                  style={({ pressed }) => [
                    styles.categoryChip,
                    isSelected && styles.categoryChipSelected,
                    pressed && styles.categoryChipPressed,
                  ]}>
                  <Text style={[styles.categoryChipText, isSelected && styles.categoryChipTextSelected]}>
                    {item === 'english' ? 'English' : 'Taglish'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Urgency level</Text>
          <View style={styles.categoryGrid}>
            {(['normal', 'urgent', 'emergency'] as const).map((item) => {
              const isSelected = urgencyLevel === item;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setUrgencyLevel(item)}
                  style={({ pressed }) => [
                    styles.categoryChip,
                    isSelected && styles.categoryChipSelected,
                    pressed && styles.categoryChipPressed,
                  ]}>
                  <Text style={[styles.categoryChipText, isSelected && styles.categoryChipTextSelected]}>
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Phrase cards"
          description={`${searchResults.length} mock phrase${searchResults.length === 1 ? '' : 's'} shown`}
        />
        {searchResults.length === 0 ? (
          <EmptyState
            title="No matching clinic phrase found."
            description="Try a simpler word like fever, cough, medicine, or English."
          />
        ) : (
          <View style={styles.phraseList}>
            {searchResults.map((phrase) => (
              <PhraseCard
                key={phrase.id}
                title={phrase.situation}
                categoryLabel={CATEGORY_LABELS[phrase.category]}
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
                sourceModuleLabel="Clinic"
              />
            ))}
          </View>
        )}
      </View>

      <InfoBanner
        title="Saved phrases"
        description="Saved clinic phrases are available anytime from the Saved tab."
      />

      {realAiEnabled && geminiBackendAvailable ? (
        <View style={styles.geminiActionBlock}>
          <AppButton
            fullWidth
            variant="outline"
            accessibilityHint="Sends the clinic phrase request to Gemini AI after confirmation"
            onPress={() => void handleGenerateGemini()}>
            {status === 'geminiLoading' ? 'Sending to Gemini…' : 'Use Gemini AI'}
          </AppButton>
          <Text style={styles.usageText}>
            Gemini text requests left today: {getRemainingTextRequests()}
          </Text>
        </View>
      ) : null}

      <AppButton
        fullWidth
        variant="outline"
        accessibilityHint="Returns to the Japan Life Dashboard"
        onPress={() => router.push('/')}>
        Back to Dashboard
      </AppButton>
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
  section: {
    gap: Spacing.md,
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
  situationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  situationCard: {
    flexGrow: 1,
    flexBasis: 150,
    minHeight: 86,
    padding: Spacing.md,
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.lg,
  },
  situationCardSelected: {
    backgroundColor: Colors.light.softRed,
    borderColor: Colors.light.primary,
  },
  situationCardPressed: {
    transform: [{ scale: 0.99 }],
  },
  situationTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '700',
  },
  situationTitleSelected: {
    color: Colors.light.primary,
  },
  situationCategory: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '600',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  categoryChip: {
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.pill,
  },
  categoryChipSelected: {
    backgroundColor: Colors.light.softRed,
    borderColor: Colors.light.primary,
  },
  categoryChipPressed: {
    transform: [{ scale: 0.98 }],
  },
  categoryChipText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
  },
  categoryChipTextSelected: {
    color: Colors.light.primary,
  },
  phraseList: {
    gap: Spacing.md,
  },
  geminiActionBlock: {
    gap: Spacing.xs,
  },
  replyCard: {
    gap: Spacing.sm,
  },
  noteBlock: {
    gap: Spacing.xs,
  },
  replyText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 24,
    fontWeight: '600',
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
  },
  todoCard: {
    gap: Spacing.sm,
  },
});
