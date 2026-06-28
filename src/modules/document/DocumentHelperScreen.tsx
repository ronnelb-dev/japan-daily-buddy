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
import { useSavedDocumentSummaries } from '@/hooks/useSavedDocumentSummaries';
import type { DocumentAiResult, DocumentLanguageMode, DocumentType } from '@/modules/document/document.types';
import { mockTranslateDocument } from '@/services/mockAi';

const PRIVACY_MESSAGE =
  'For this MVP, document help uses mock results only. Later, ask for confirmation before sending any document text or image to AI.';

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

const DOCUMENT_TYPE_ORDER: DocumentType[] = [
  'cityHall',
  'apartment',
  'bill',
  'clinic',
  'work',
  'school',
  'delivery',
  'other',
];

const LANGUAGE_MODE_LABELS: Record<DocumentLanguageMode, string> = {
  english: 'English',
  taglish: 'Taglish',
};

export function DocumentHelperScreen() {
  const router = useRouter();
  const [japaneseText, setJapaneseText] = useState('');
  const [languageMode, setLanguageMode] = useState<DocumentLanguageMode>('english');
  const [documentType, setDocumentType] = useState<DocumentType>('cityHall');
  const [result, setResult] = useState<DocumentAiResult | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'saved' | 'duplicate'>('idle');
  const [mockError, setMockError] = useState<string | null>(null);
  const {
    isSaving,
    error: savedSummaryError,
    saveDocumentSummary,
  } = useSavedDocumentSummaries();

  const handleGenerate = () => {
    const trimmedText = japaneseText.trim();

    if (!trimmedText) {
      setInputError('Paste Japanese text first.');
      setResult(null);
      return;
    }

    setInputError(null);
    setMockError(null);
    setStatus('loading');

    try {
      const nextResult = mockTranslateDocument({
        japaneseText: trimmedText,
        languageMode,
        documentType,
      });

      setResult(nextResult);
      setStatus('idle');
    } catch {
      setStatus('idle');
      setMockError('Mock document help could not create a result. Please try again.');
    }
  };

  const handleSave = async () => {
    if (!result) return;

    const saveResult = await saveDocumentSummary({
      documentType,
      inputPreview: japaneseText.trim().slice(0, 120),
      simpleSummary: result.simpleSummary,
      translation: result.translation,
      importantFields: result.importantFields,
      suggestedAction: result.suggestedAction,
      warnings: result.warnings,
      disclaimer: result.disclaimer,
      languageMode,
    });

    if (saveResult === 'saved') {
      setStatus('saved');
    } else if (saveResult === 'duplicate') {
      setStatus('duplicate');
    }
  };

  const handleClear = () => {
    setJapaneseText('');
    setResult(null);
    setInputError(null);
    setMockError(null);
    setStatus('idle');
  };

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Document Helper
        </Text>
        <Text style={styles.screenSubtitle}>
          Paste Japanese document text and get a simple mock summary for daily life in Japan.
        </Text>
      </View>

      <InfoBanner title="Private mock MVP" description={PRIVACY_MESSAGE} />

      {mockError ? <InfoBanner variant="danger" title="Document helper problem" description={mockError} /> : null}

      {savedSummaryError ? (
        <InfoBanner variant="danger" title="Saved summary problem" description={savedSummaryError} />
      ) : null}

      {status === 'saved' ? (
        <InfoBanner
          variant="success"
          title="Document summary saved"
          description="You can find this mock summary in the Saved tab."
        />
      ) : null}

      {status === 'duplicate' ? (
        <InfoBanner
          variant="warning"
          title="Already saved"
          description="This mock document summary is already in your Saved tab."
        />
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title="Paste document text"
          description="Use this for city hall notices, apartment letters, bills, clinic forms, work or school notices, delivery slips, bank or insurance notices, and more."
        />
        <AppCard style={styles.formCard}>
          <AppTextInput
            label="Japanese text"
            value={japaneseText}
            placeholder="ここに日本語の文章を貼り付けてください。"
            multiline
            textAlignVertical="top"
            autoCapitalize="none"
            autoCorrect={false}
            error={inputError ?? undefined}
            style={styles.textArea}
            onChangeText={(value) => {
              setJapaneseText(value);
              setInputError(null);
              setStatus('idle');
            }}
          />

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Language mode</Text>
            <View style={styles.chipGrid}>
              {(['english', 'taglish'] as DocumentLanguageMode[]).map((mode) => (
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
            <Text style={styles.fieldLabel}>Document type</Text>
            <View style={styles.chipGrid}>
              {DOCUMENT_TYPE_ORDER.map((type) => (
                <OptionChip
                  key={type}
                  label={DOCUMENT_TYPE_LABELS[type]}
                  selected={documentType === type}
                  onPress={() => {
                    setDocumentType(type);
                    setStatus('idle');
                  }}
                />
              ))}
            </View>
          </View>

          <View style={styles.actionRow}>
            <AppButton
              accessibilityHint="Creates a local mock summary and translation"
              onPress={handleGenerate}
              disabled={status === 'loading'}
              style={styles.actionButton}>
              {status === 'loading' ? 'Creating mock result…' : 'Summarize document'}
            </AppButton>
            <AppButton
              variant="outline"
              accessibilityHint="Clears the document input and mock result"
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
          description="This result is sample guidance only, not an official translation."
        />
        {status === 'loading' ? (
          <AppCard style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Creating mock summary…</Text>
          </AppCard>
        ) : null}

        {!result && status !== 'loading' ? (
          <EmptyState
            title="No document result yet."
            description="Paste Japanese text, choose the options, then summarize the document."
          />
        ) : null}

        {result ? (
          <View style={styles.resultList}>
            <ResultCard title="Detected language" body={result.detectedLanguage} />
            <ResultCard title="Simple summary" body={result.simpleSummary} />
            <ResultCard title="Translation" body={result.translation} />

            <AppCard style={styles.resultCard}>
              <Text style={styles.cardTitle}>Important fields</Text>
              {result.importantFields.map((field) => (
                <View key={`${field.label}-${field.value}`} style={styles.fieldRow}>
                  <Text style={styles.fieldRowLabel}>{field.label}</Text>
                  <Text selectable style={styles.cardDescription}>{field.value}</Text>
                </View>
              ))}
            </AppCard>

            <ResultCard title="Suggested action" body={result.suggestedAction} />

            <AppCard style={styles.resultCard}>
              <Text style={styles.cardTitle}>Warnings</Text>
              {result.warnings.map((warning) => (
                <Text key={warning} style={styles.cardDescription}>• {warning}</Text>
              ))}
            </AppCard>

            <InfoBanner variant="warning" title="Disclaimer" description={result.disclaimer} />

            <AppButton
              variant="secondary"
              fullWidth
              disabled={isSaving}
              accessibilityHint="Saves this mock document summary locally"
              onPress={() => void handleSave()}>
              {isSaving ? 'Saving…' : 'Save summary'}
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
  fieldRow: {
    gap: Spacing.xs,
  },
  fieldRowLabel: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
  },
});
