import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { useSavedPhrases } from '@/hooks/useSavedPhrases';
import type { ClinicPhrase, ClinicPhraseCategory } from '@/modules/clinic/clinic.types';
import { mockGenerateClinicPhrase, mockSearchClinicPhrases } from '@/services/mockAi';
import { copyPhraseToClipboard } from '@/services/phraseClipboard';

const DISCLAIMER =
  'This is only a language guide. For urgent or serious symptoms, call emergency services or visit a medical professional.';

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
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ClinicPhraseCategory | 'all'>('all');
  const [selectedSituationId, setSelectedSituationId] = useState(MOCK_CLINIC_PHRASES[0]?.id ?? '');
  const [copiedPhraseId, setCopiedPhraseId] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const {
    isSaving: isSavingPhrase,
    error: savedPhraseError,
    isPhraseSaved,
    toggleSavedPhrase,
  } = useSavedPhrases();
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

  const toSavedPhraseInput = (phrase: ClinicPhrase) => ({
    sourceModule: 'clinic' as const,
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
          Clinic Helper
        </Text>
        <Text style={styles.screenSubtitle}>
          Quick Japanese phrases for clinic visits, with romaji and English/Taglish meaning.
        </Text>
      </View>

      <InfoBanner variant="warning" title="Language guide only" description={DISCLAIMER} />

      {copyMessage ? <InfoBanner title="Copy helper" description={copyMessage} /> : null}

      {savedPhraseError ? (
        <InfoBanner variant="danger" title="Saved phrase problem" description={savedPhraseError} />
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title="Choose a situation"
          description="Tap a common clinic situation to preview a mock phrase."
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
          title="Mock phrase result"
          description="Prepared now so real AI can replace this mock response later."
        />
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
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Search all phrases"
          description="Filter by symptom, medicine, insurance, appointment, or help."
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
  todoCard: {
    gap: Spacing.sm,
  },
});
