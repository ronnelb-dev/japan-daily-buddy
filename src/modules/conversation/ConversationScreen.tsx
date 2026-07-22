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
import { MOCK_CONVERSATION_PHRASES } from '@/data/mockConversationPhrases';
import { useSavedPhrases } from '@/hooks/useSavedPhrases';
import { useAiHistory } from '@/hooks/useAiHistory';
import { useAiSettings } from '@/hooks/useAiSettings';
import { useAiUsageLimits } from '@/hooks/useAiUsageLimits';
import { useUserProfile } from '@/hooks/useUserProfile';
import type {
  ConversationPhrase,
  ConversationPhraseCategory,
  ConversationPoliteLevel,
  ConversationTone,
} from '@/modules/conversation/conversation.types';
import {
  generateConversationHelpWithGemini,
  canUseGeminiBackend,
  isGeminiNetworkAvailable,
} from '@/services/api/aiClient';
import { mockConversationHelp, mockSearchConversationPhrases } from '@/services/mockAi';
import { copyPhraseToClipboard } from '@/services/phraseClipboard';
import { AI_USAGE_LIMIT_REACHED_MESSAGE } from '@/constants/aiUsage';

const INFO_MESSAGE =
  'This is mock language help for daily life in Japan. Please confirm important details with a trusted person or official staff.';
const GEMINI_CONFIRMATION_MESSAGE =
  'This will send your conversation request to Gemini AI. Please avoid sharing sensitive personal information.';

const CATEGORY_LABELS: Record<ConversationPhraseCategory, string> = {
  travel: 'Travel',
  shopping: 'Shopping',
  restaurant: 'Restaurant',
  apartment: 'Apartment',
  cityHall: 'City hall',
  emergencyHelp: 'Emergency help',
  dailyConversation: 'Daily conversation',
};

const CATEGORY_ORDER: ConversationPhraseCategory[] = [
  'travel',
  'shopping',
  'restaurant',
  'apartment',
  'cityHall',
  'emergencyHelp',
  'dailyConversation',
];

const TONE_LABELS: Record<ConversationTone, string> = {
  polite: 'Polite',
  casual: 'Casual',
  verySimple: 'Very simple',
};

export function ConversationScreen() {
  const router = useRouter();
  const { value: aiSettings } = useAiSettings();
  const { value: userProfile } = useUserProfile();
  const { addAiHistoryItem } = useAiHistory();
  const [situation, setSituation] = useState('asking for help politely');
  const [message, setMessage] = useState('Can you help me?');
  const [languageMode, setLanguageMode] = useState<'english' | 'taglish'>('english');
  const [tone, setTone] = useState<ConversationTone>('polite');
  const [generatedResult, setGeneratedResult] = useState(() =>
    mockConversationHelp({ situation, message, tone }),
  );
  const [geminiResult, setGeminiResult] = useState<{
    japanesePhrase: string;
    romaji: string;
    englishMeaning: string;
    taglishMeaning?: string;
    suggestedReplies: string[];
    usageNotes: string[];
    warnings: string[];
    disclaimer: string;
  } | null>(null);
  const [analysisSource, setAnalysisSource] = useState<'mock' | 'gemini' | null>('mock');
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ConversationPhraseCategory | 'all'>('all');
  const [selectedPoliteLevel, setSelectedPoliteLevel] = useState<ConversationPoliteLevel | 'all'>('all');
  const [copiedPhraseId, setCopiedPhraseId] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const [mockError, setMockError] = useState<string | null>(null);
  const [geminiError, setGeminiError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'mockLoading' | 'geminiLoading'>('idle');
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

  const searchResults = useMemo(() => {
    return mockSearchConversationPhrases(query).filter((phrase) => {
      const categoryMatches = selectedCategory === 'all' || phrase.category === selectedCategory;
      const politeLevelMatches =
        selectedPoliteLevel === 'all' || phrase.politeLevel === selectedPoliteLevel;

      return categoryMatches && politeLevelMatches;
    });
  }, [query, selectedCategory, selectedPoliteLevel]);

  const handleGeneratePhrase = () => {
    const nextResult = mockConversationHelp({ situation, message, tone });
    setGeneratedResult(nextResult);
    setCopyMessage(null);
    setAnalysisSource('mock');
    setMockError(null);
    void addAiHistoryItem({
      sourceModule: 'conversation',
      resultSource: 'mock',
      title: `Conversation helper: ${situation.trim() || 'Mock result'}`,
      inputPreview: `${situation.trim()} ${message.trim()}`.trim().slice(0, 120),
      resultPreview: nextResult.phrase.englishMeaning.slice(0, 160),
      warnings: nextResult.phrase.notes ? [nextResult.phrase.notes] : undefined,
    });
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
    const trimmedMessage = message.trim();

    if (!trimmedSituation || !trimmedMessage) {
      setGeminiError('Enter both a situation and a message first.');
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
      const result = await generateConversationHelpWithGemini({
        situation: trimmedSituation,
        userMessage: trimmedMessage,
        tone,
        languageMode,
      });

      setGeminiResult(result);
      setAnalysisSource('gemini');
      const usageUpdated = await incrementTextUsage();
      if (!usageUpdated) {
        setGeminiError('Gemini AI usage could not be updated. Please try again.');
      }
      void addAiHistoryItem({
        sourceModule: 'conversation',
        resultSource: 'geminiText',
        title: `Conversation helper: ${trimmedSituation}`,
        inputPreview: `${trimmedSituation} ${trimmedMessage}`.trim().slice(0, 120),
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
          : 'Gemini AI could not generate a conversation helper response right now.',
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
        'Send conversation help to Gemini AI?',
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

  const handleCopyPhrase = async (phrase: ConversationPhrase) => {
    const didCopy = await copyPhraseToClipboard(phrase.japanese);

    setCopiedPhraseId(phrase.id);
    setCopyMessage(
      didCopy
        ? 'Japanese phrase copied.'
        : 'Select the Japanese phrase text above to copy it on this device.',
    );
  };

  const toSavedPhraseInput = (phrase: ConversationPhrase) => ({
    sourceModule: 'conversation' as const,
    resultSource: 'mock' as const,
    situation: phrase.situation,
    category: CATEGORY_LABELS[phrase.category],
    japanese: phrase.japanese,
    romaji: phrase.romaji,
    englishMeaning: phrase.englishMeaning,
    taglishMeaning: phrase.taglishMeaning,
    notes: phrase.notes,
  });

  const toSavedGeminiPhraseInput = () =>
    geminiResult
      ? {
          sourceModule: 'conversation' as const,
          resultSource: 'geminiText' as const,
          situation: situation.trim() || 'conversation help',
          category: 'Gemini AI result',
          japanese: geminiResult.japanesePhrase,
          romaji: geminiResult.romaji,
          englishMeaning: geminiResult.englishMeaning,
          taglishMeaning: geminiResult.taglishMeaning,
          notes: geminiResult.usageNotes.join(' '),
        }
      : null;
  const savedGeminiPhraseInput = toSavedGeminiPhraseInput();
  const activeSuggestedReplies =
    analysisSource === 'gemini' ? geminiResult?.suggestedReplies ?? [] : generatedResult.suggestedReplies;

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Conversation Helper
        </Text>
        <Text style={styles.screenSubtitle}>
          {beginnerMode
            ? 'Simple Japanese phrases for daily-life situations.'
            : 'Simple Japanese phrases for daily-life situations, with romaji and English/Taglish meaning.'}
        </Text>
      </View>

      <InfoBanner
        title={beginnerMode ? 'Beginner mode on' : 'Mock conversation helper'}
        description={
          beginnerMode
            ? 'Simple wording and polite defaults are on. You can still open the full options below.'
            : INFO_MESSAGE
        }
      />
      {realAiEnabled ? (
        <InfoBanner
          title="Gemini AI is available"
          description={
            beginnerMode
              ? 'Mock mode stays the default. Use Gemini only when you want extra help.'
              : 'Mock mode stays the default. You can optionally send a conversation request to Gemini after confirmation.'
          }
        />
      ) : (
        <InfoBanner
          title="Gemini AI is off"
          description="Mock mode stays the default. Turn on Gemini AI in Settings to use the online helper."
        />
      )}

      {copyMessage ? <InfoBanner title="Copy helper" description={copyMessage} /> : null}
      {mockError ? <InfoBanner variant="danger" title="Mock result problem" description={mockError} /> : null}
      {geminiError ? <InfoBanner variant="danger" title="Gemini AI problem" description={geminiError} /> : null}

      {savedPhraseError ? (
        <InfoBanner variant="danger" title="Saved phrase problem" description={savedPhraseError} />
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title={beginnerMode ? 'Simple phrase helper' : 'Mock AI phrase helper'}
          description={
            beginnerMode
              ? 'Describe what you want to say. You will get a calm local mock phrase.'
              : 'Describe what you want to say. This returns a local mock phrase only.'
          }
        />
        <AppCard style={styles.formCard}>
          <AppTextInput
            label="Situation"
            value={situation}
            placeholder="Example: restaurant ordering"
            autoCapitalize="none"
            onChangeText={setSituation}
          />
          <AppTextInput
            label="What do you want to say?"
            value={message}
            placeholder="Example: Can you help me?"
            multiline
            onChangeText={setMessage}
          />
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
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Tone</Text>
            <View style={styles.chipGrid}>
              {(['polite', 'casual', 'verySimple'] as ConversationTone[]).map((item) => {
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
                      {TONE_LABELS[item]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <AppButton
            fullWidth
            accessibilityHint="Generates a local mock Japanese conversation phrase"
            onPress={handleGeneratePhrase}>
            Generate mock phrase
          </AppButton>
          {realAiEnabled && geminiBackendAvailable ? (
            <AppButton
              fullWidth
              variant="outline"
              accessibilityHint="Sends the conversation request to Gemini AI after confirmation"
              onPress={() => void handleGenerateGemini()}>
              {status === 'geminiLoading' ? 'Sending to Gemini…' : 'Use Gemini AI'}
            </AppButton>
          ) : null}
          {realAiEnabled && geminiBackendAvailable ? (
            <Text style={styles.usageText}>
              Gemini text requests left today: {getRemainingTextRequests()}
            </Text>
          ) : null}
        </AppCard>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title={analysisSource === 'gemini' ? 'Gemini AI result' : 'Mock result'}
          description={
            analysisSource === 'gemini'
              ? beginnerMode
                ? 'This came from Gemini after confirmation.'
                : 'This came from Gemini after confirmation.'
              : beginnerMode
                ? 'Prepared locally and ready for a clearer AI replacement later.'
                : 'Prepared so real AI can replace the mock response later.'
          }
        />
        {analysisSource === 'gemini' && geminiResult ? (
          <PhraseCard
            title={situation.trim() || 'Conversation help'}
            categoryLabel={`Conversation • ${tone}`}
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
            sourceModuleLabel="Conversation"
          />
        ) : (
          <PhraseCard
            title={generatedResult.phrase.situation}
            categoryLabel={CATEGORY_LABELS[generatedResult.phrase.category]}
            japanese={generatedResult.phrase.japanese}
            romaji={generatedResult.phrase.romaji}
            englishMeaning={generatedResult.phrase.englishMeaning}
            taglishMeaning={generatedResult.phrase.taglishMeaning}
            notes={generatedResult.phrase.notes}
            badgeLabel={generatedResult.source === 'mock' ? 'Mock' : undefined}
            isCopied={copiedPhraseId === generatedResult.phrase.id}
            isSaved={isPhraseSaved(toSavedPhraseInput(generatedResult.phrase))}
            onCopy={() => void handleCopyPhrase(generatedResult.phrase)}
            onToggleSave={() => void toggleSavedPhrase(toSavedPhraseInput(generatedResult.phrase))}
            saveLabel={isSavingPhrase ? 'Saving…' : 'Save phrase'}
            unsaveLabel={isSavingPhrase ? 'Updating…' : 'Remove saved'}
            sourceModuleLabel="Conversation"
          />
        )}
        <AppCard style={styles.replyCard}>
          <Text style={styles.cardTitle}>Suggested replies</Text>
          {activeSuggestedReplies.map((reply) => (
            <Text key={reply} selectable style={styles.replyText}>
              {reply}
            </Text>
          ))}
          {analysisSource === 'gemini' && geminiResult?.usageNotes.length ? (
            <View style={styles.noteBlock}>
              <Text style={styles.cardTitle}>Usage notes</Text>
              {geminiResult.usageNotes.map((note) => (
                <Text key={note} selectable style={styles.replyText}>
                  {note}
                </Text>
              ))}
            </View>
          ) : null}
        </AppCard>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Browse phrases"
          description={
            beginnerMode
              ? 'Search simple daily-life Japanese phrases.'
              : 'Search or filter simple daily-life Japanese phrases.'
          }
        />
        <AppTextInput
          label="Search phrase"
          value={query}
          placeholder="Example: train, slowly, city hall"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setQuery}
        />

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Category</Text>
          <View style={styles.chipGrid}>
            <FilterChip
              label="All"
              selected={selectedCategory === 'all'}
              onPress={() => setSelectedCategory('all')}
            />
            {CATEGORY_ORDER.map((category) => (
              <FilterChip
                key={category}
                label={CATEGORY_LABELS[category]}
                selected={selectedCategory === category}
                onPress={() => setSelectedCategory(category)}
              />
            ))}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Polite level</Text>
          <View style={styles.chipGrid}>
            <FilterChip
              label="All"
              selected={selectedPoliteLevel === 'all'}
              onPress={() => setSelectedPoliteLevel('all')}
            />
            <FilterChip
              label="Polite"
              selected={selectedPoliteLevel === 'polite'}
              onPress={() => setSelectedPoliteLevel('polite')}
            />
            <FilterChip
              label="Casual"
              selected={selectedPoliteLevel === 'casual'}
              onPress={() => setSelectedPoliteLevel('casual')}
            />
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
            title="No matching conversation phrase found."
            description="Try a simpler word like train, help, restaurant, slow, or thank you."
          />
        ) : (
          <View style={styles.phraseList}>
            {searchResults.map((phrase) => (
              <PhraseCard
                key={phrase.id}
                title={phrase.situation}
                categoryLabel={`${CATEGORY_LABELS[phrase.category]} • ${phrase.politeLevel}`}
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
                sourceModuleLabel="Conversation"
              />
            ))}
          </View>
        )}
      </View>

      <InfoBanner
        title="Saved phrases"
        description="Saved conversation phrases are available anytime from the Saved tab."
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
  replyCard: {
    gap: Spacing.sm,
  },
  noteBlock: {
    gap: Spacing.xs,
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
  replyText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 24,
    fontWeight: '600',
  },
  phraseList: {
    gap: Spacing.md,
  },
  todoCard: {
    gap: Spacing.sm,
  },
});
