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
import { MOCK_WORK_PHRASES } from '@/data/mockWorkPhrases';
import { useSavedPhrases } from '@/hooks/useSavedPhrases';
import { copyPhraseToClipboard } from '@/services/phraseClipboard';
import type { WorkJobType, WorkPhrase, WorkPhraseCategory } from '@/modules/work/work.types';

const DISCLAIMER =
  'These are sample workplace phrases. Actual wording may depend on your job, manager, and workplace situation.';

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
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<WorkPhraseCategory | 'all'>('all');
  const [selectedJobType, setSelectedJobType] = useState<WorkJobType | 'all'>('all');
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [showRomaji, setShowRomaji] = useState(false);
  const [showMeaning, setShowMeaning] = useState(false);
  const [copiedPhraseId, setCopiedPhraseId] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const {
    isSaving: isSavingPhrase,
    error: savedPhraseError,
    isPhraseSaved,
    toggleSavedPhrase,
  } = useSavedPhrases();

  const filteredPhrases = useMemo(() => {
    return searchWorkPhrases(MOCK_WORK_PHRASES, query).filter((phrase) => {
      const categoryMatches = selectedCategory === 'all' || phrase.category === selectedCategory;
      const jobTypeMatches = selectedJobType === 'all' || phrase.jobType === selectedJobType;

      return categoryMatches && jobTypeMatches;
    });
  }, [query, selectedCategory, selectedJobType]);

  const practicePhrase = filteredPhrases[practiceIndex % Math.max(filteredPhrases.length, 1)];

  const handleCopyPhrase = async (phrase: WorkPhrase) => {
    const didCopy = await copyPhraseToClipboard(phrase.japanese);

    setCopiedPhraseId(phrase.id);
    setCopyMessage(
      didCopy
        ? 'Japanese phrase copied.'
        : 'Select the Japanese phrase text above to copy it on this device.',
    );
  };

  const handleKnowThis = () => {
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
          Work Phrase Practice
        </Text>
        <Text style={styles.screenSubtitle}>
          Practice useful Japanese for part-time jobs, shifts, customers, and coworkers.
        </Text>
      </View>

      <InfoBanner variant="warning" title="Workplace wording note" description={DISCLAIMER} />

      {copyMessage ? <InfoBanner title="Copy helper" description={copyMessage} /> : null}

      {savedPhraseError ? (
        <InfoBanner variant="danger" title="Saved phrase problem" description={savedPhraseError} />
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title="Practice mode"
          description="No speech or audio yet — just reveal the help when you need it."
        />
        {practicePhrase ? (
          <AppCard style={styles.practiceCard}>
            <View style={styles.practiceHeader}>
              <Text style={styles.cardEyebrow}>
                {CATEGORY_LABELS[practicePhrase.category]} • {JOB_TYPE_LABELS[practicePhrase.jobType]}
              </Text>
              <Text style={styles.cardTitle}>{practicePhrase.situation}</Text>
            </View>
            <Text selectable style={styles.practiceJapanese}>
              {practicePhrase.japanese}
            </Text>
            {showRomaji ? (
              <Text selectable style={styles.cardDescription}>
                {practicePhrase.romaji}
              </Text>
            ) : null}
            {showMeaning ? (
              <View style={styles.practiceMeaning}>
                <Text style={styles.cardDescription}>{practicePhrase.englishMeaning}</Text>
                {practicePhrase.taglishMeaning ? (
                  <Text style={styles.cardDescription}>{practicePhrase.taglishMeaning}</Text>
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
          title="Find work phrases"
          description="Filter by workplace situation or job type."
        />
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
          description={`${filteredPhrases.length} work phrase${filteredPhrases.length === 1 ? '' : 's'} shown`}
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
  practiceJapanese: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xl,
    lineHeight: 32,
    fontWeight: '700',
  },
  practiceMeaning: {
    gap: Spacing.xs,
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
