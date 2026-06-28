import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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
import type {
  ConversationPhrase,
  ConversationPhraseCategory,
  ConversationPoliteLevel,
  ConversationTone,
} from '@/modules/conversation/conversation.types';
import { mockConversationHelp, mockSearchConversationPhrases } from '@/services/mockAi';
import { copyPhraseToClipboard } from '@/services/phraseClipboard';

const INFO_MESSAGE =
  'This is mock language help for daily life in Japan. Please confirm important details with a trusted person or official staff.';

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
  const [situation, setSituation] = useState('asking for help politely');
  const [message, setMessage] = useState('Can you help me?');
  const [tone, setTone] = useState<ConversationTone>('polite');
  const [generatedResult, setGeneratedResult] = useState(() =>
    mockConversationHelp({ situation, message, tone }),
  );
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ConversationPhraseCategory | 'all'>('all');
  const [selectedPoliteLevel, setSelectedPoliteLevel] = useState<ConversationPoliteLevel | 'all'>('all');
  const [copiedPhraseId, setCopiedPhraseId] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const {
    isSaving: isSavingPhrase,
    error: savedPhraseError,
    isPhraseSaved,
    toggleSavedPhrase,
  } = useSavedPhrases();

  const searchResults = useMemo(() => {
    return mockSearchConversationPhrases(query).filter((phrase) => {
      const categoryMatches = selectedCategory === 'all' || phrase.category === selectedCategory;
      const politeLevelMatches =
        selectedPoliteLevel === 'all' || phrase.politeLevel === selectedPoliteLevel;

      return categoryMatches && politeLevelMatches;
    });
  }, [query, selectedCategory, selectedPoliteLevel]);

  const handleGeneratePhrase = () => {
    setGeneratedResult(mockConversationHelp({ situation, message, tone }));
    setCopyMessage(null);
  };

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
    situation: phrase.situation,
    category: CATEGORY_LABELS[phrase.category],
    japanese: phrase.japanese,
    romaji: phrase.romaji,
    englishMeaning: phrase.englishMeaning,
    taglishMeaning: phrase.taglishMeaning,
    notes: phrase.notes,
  });

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Conversation Helper
        </Text>
        <Text style={styles.screenSubtitle}>
          Simple Japanese phrases for daily-life situations, with romaji and English/Taglish meaning.
        </Text>
      </View>

      <InfoBanner title="Mock conversation helper" description={INFO_MESSAGE} />

      {copyMessage ? <InfoBanner title="Copy helper" description={copyMessage} /> : null}

      {savedPhraseError ? (
        <InfoBanner variant="danger" title="Saved phrase problem" description={savedPhraseError} />
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title="Mock AI phrase helper"
          description="Describe what you want to say. This returns a local mock phrase only."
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
        </AppCard>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Generated mock result"
          description="Prepared so real AI can replace the mock response later."
        />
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
        <AppCard style={styles.replyCard}>
          <Text style={styles.cardTitle}>Suggested replies</Text>
          {generatedResult.suggestedReplies.map((reply) => (
            <Text key={reply} selectable style={styles.replyText}>
              {reply}
            </Text>
          ))}
        </AppCard>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Browse phrases"
          description="Search or filter simple daily-life Japanese phrases."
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
