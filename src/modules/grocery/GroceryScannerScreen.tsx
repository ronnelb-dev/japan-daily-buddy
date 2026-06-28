import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useSavedGroceryScans } from '@/hooks/useSavedGroceryScans';
import type {
  GroceryConcern,
  GroceryLabelAnalysisResult,
  GroceryLanguageMode,
} from '@/modules/grocery/grocery.types';
import { mockAnalyzeGroceryLabel } from '@/services/mockAi';

const SAFETY_MESSAGE =
  'This MVP uses mock results only. Always check the actual label carefully, especially for allergies or dietary restrictions.';

const LANGUAGE_MODE_LABELS: Record<GroceryLanguageMode, string> = {
  english: 'English',
  taglish: 'Taglish',
};

const CONCERN_LABELS: Record<GroceryConcern, string> = {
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

const CONCERN_ORDER: GroceryConcern[] = [
  'allergies',
  'pork',
  'alcohol',
  'caffeine',
  'spicyFood',
  'dairy',
  'seafood',
  'vegetarian',
  'expirationDate',
  'cookingInstructions',
];

export function GroceryScannerScreen() {
  const router = useRouter();
  const [labelText, setLabelText] = useState('');
  const [languageMode, setLanguageMode] = useState<GroceryLanguageMode>('english');
  const [selectedConcerns, setSelectedConcerns] = useState<GroceryConcern[]>([]);
  const [result, setResult] = useState<GroceryLabelAnalysisResult | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [mockError, setMockError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'saved' | 'duplicate'>('idle');
  const { isSaving, error: savedScanError, saveGroceryScan } = useSavedGroceryScans();

  const toggleConcern = (concern: GroceryConcern) => {
    setSelectedConcerns((currentConcerns) =>
      currentConcerns.includes(concern)
        ? currentConcerns.filter((item) => item !== concern)
        : [...currentConcerns, concern],
    );
    setStatus('idle');
  };

  const handleAnalyze = () => {
    const trimmedText = labelText.trim();

    if (!trimmedText) {
      setInputError('Paste Japanese label text first.');
      setResult(null);
      return;
    }

    setInputError(null);
    setMockError(null);
    setStatus('loading');

    try {
      const nextResult = mockAnalyzeGroceryLabel({
        japaneseText: trimmedText,
        languageMode,
        concerns: selectedConcerns,
      });

      setResult(nextResult);
      setStatus('idle');
    } catch {
      setStatus('idle');
      setMockError('Mock grocery label help could not create a result. Please try again.');
    }
  };

  const handleSave = async () => {
    if (!result) return;

    const saveResult = await saveGroceryScan({
      inputPreview: labelText.trim().slice(0, 120),
      productType: result.productType,
      simpleExplanation: result.simpleExplanation,
      ingredientsSummary: result.ingredientsSummary,
      allergenWarnings: result.allergenWarnings,
      dietaryWarnings: result.dietaryWarnings,
      expirationInfo: result.expirationInfo,
      storageInfo: result.storageInfo,
      cookingInstructions: result.cookingInstructions,
      suggestedAction: result.suggestedAction,
      disclaimer: result.disclaimer,
      languageMode,
      concerns: selectedConcerns,
    });

    if (saveResult === 'saved') {
      setStatus('saved');
    } else if (saveResult === 'duplicate') {
      setStatus('duplicate');
    }
  };

  const handleClear = () => {
    setLabelText('');
    setResult(null);
    setInputError(null);
    setMockError(null);
    setStatus('idle');
  };

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Grocery Label Scanner
        </Text>
        <Text style={styles.screenSubtitle}>
          Paste Japanese grocery, conbini, or food label text and get a simple mock explanation.
        </Text>
      </View>

      <InfoBanner title="Mock label help" description={SAFETY_MESSAGE} />

      {mockError ? <InfoBanner variant="danger" title="Grocery helper problem" description={mockError} /> : null}

      {savedScanError ? (
        <InfoBanner variant="danger" title="Saved grocery problem" description={savedScanError} />
      ) : null}

      {status === 'saved' ? (
        <InfoBanner
          variant="success"
          title="Grocery scan saved"
          description="You can find this mock label explanation in the Saved tab."
        />
      ) : null}

      {status === 'duplicate' ? (
        <InfoBanner
          variant="warning"
          title="Already saved"
          description="This mock grocery scan is already in your Saved tab."
        />
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title="Paste label text"
          description="Use this for ingredients, allergens, expiration dates, nutrition labels, cooking instructions, storage instructions, and product warnings."
        />
        <AppCard style={styles.formCard}>
          <AppTextInput
            label="Japanese label text"
            value={labelText}
            placeholder="原材料名、アレルゲン、消費期限などを貼り付けてください。"
            multiline
            textAlignVertical="top"
            autoCapitalize="none"
            autoCorrect={false}
            error={inputError ?? undefined}
            style={styles.textArea}
            onChangeText={(value) => {
              setLabelText(value);
              setInputError(null);
              setStatus('idle');
            }}
          />

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Language mode</Text>
            <View style={styles.chipGrid}>
              {(['english', 'taglish'] as GroceryLanguageMode[]).map((mode) => (
                <OptionChip
                  key={mode}
                  label={LANGUAGE_MODE_LABELS[mode]}
                  selected={languageMode === mode}
                  onPress={() => {
                    setLanguageMode(mode);
                    setStatus('idle');
                  }}
                />
              ))}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>User concerns</Text>
            <View style={styles.chipGrid}>
              {CONCERN_ORDER.map((concern) => (
                <OptionChip
                  key={concern}
                  label={CONCERN_LABELS[concern]}
                  selected={selectedConcerns.includes(concern)}
                  onPress={() => toggleConcern(concern)}
                />
              ))}
            </View>
          </View>

          <View style={styles.actionRow}>
            <AppButton
              accessibilityHint="Creates a local mock grocery label explanation"
              onPress={handleAnalyze}
              disabled={status === 'loading'}
              style={styles.actionButton}>
              {status === 'loading' ? 'Checking label…' : 'Analyze label'}
            </AppButton>
            <AppButton
              variant="outline"
              accessibilityHint="Clears the label input and mock result"
              onPress={handleClear}
              style={styles.actionButton}>
              Clear
            </AppButton>
          </View>
        </AppCard>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Mock result"
          description="This result is sample guidance only, not a medical or official food safety check."
        />

        {status === 'loading' ? (
          <AppCard style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Creating mock label explanation…</Text>
          </AppCard>
        ) : null}

        {!result && status !== 'loading' ? (
          <EmptyState
            title="No grocery result yet."
            description="Paste Japanese label text, choose concerns, then analyze the label."
          />
        ) : null}

        {result ? (
          <View style={styles.resultList}>
            <ResultCard title="Product type" body={result.productType} />
            <ResultCard title="Simple explanation" body={result.simpleExplanation} />
            <ResultCard title="Ingredients summary" body={result.ingredientsSummary} />
            <ResultCard title="Nutrition info" body={result.nutritionInfo} />
            <ListResultCard title="Allergy warnings" items={result.allergenWarnings} />
            <ListResultCard title="Dietary warnings" items={result.dietaryWarnings} />
            <ResultCard
              title="Expiration / storage info"
              body={`${result.expirationInfo}\n\n${result.storageInfo}`}
            />
            <ResultCard title="Cooking instructions" body={result.cookingInstructions} />
            <ResultCard title="Suggested action" body={result.suggestedAction} />
            <InfoBanner variant="warning" title="Disclaimer" description={result.disclaimer} />

            <AppButton
              variant="secondary"
              fullWidth
              disabled={isSaving}
              accessibilityHint="Saves this mock grocery label explanation locally"
              onPress={() => void handleSave()}>
              {isSaving ? 'Saving…' : 'Save grocery scan'}
            </AppButton>
          </View>
        ) : null}
      </View>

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

function OptionChip({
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

function ResultCard({ title, body }: { title: string; body: string }) {
  return (
    <AppCard style={styles.resultCard}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text selectable style={styles.cardDescription}>{body}</Text>
    </AppCard>
  );
}

function ListResultCard({ title, items }: { title: string; items: string[] }) {
  return (
    <AppCard style={styles.resultCard}>
      <Text style={styles.cardTitle}>{title}</Text>
      {items.length ? (
        items.map((item) => (
          <Text key={item} selectable style={styles.cardDescription}>
            • {item}
          </Text>
        ))
      ) : (
        <Text style={styles.cardDescription}>No specific warning found in this mock result.</Text>
      )}
    </AppCard>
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
  textArea: {
    minHeight: 160,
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
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  actionButton: {
    flexGrow: 1,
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
  resultList: {
    gap: Spacing.md,
  },
  resultCard: {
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
});
