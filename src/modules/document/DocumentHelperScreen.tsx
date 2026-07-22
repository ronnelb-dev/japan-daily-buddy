import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { AI_USAGE_LIMIT_REACHED_MESSAGE } from '@/constants/aiUsage';
import { useAiSettings } from '@/hooks/useAiSettings';
import { useAiHistory } from '@/hooks/useAiHistory';
import { useAiUsageLimits } from '@/hooks/useAiUsageLimits';
import { useSavedDocumentSummaries } from '@/hooks/useSavedDocumentSummaries';
import { useUserProfile } from '@/hooks/useUserProfile';
import type { DocumentAiResult, DocumentLanguageMode, DocumentType } from '@/modules/document/document.types';
import {
  clearSelectedImage,
  pickImageFromLibrary,
  takePhotoWithCamera,
  type SelectedImage,
} from '@/services/media/imagePickerService';
import {
  analyzeDocumentImageWithGemini,
  canUseGeminiBackend,
  isGeminiNetworkAvailable,
  summarizeDocumentWithGemini,
} from '@/services/api/aiClient';
import { mockTranslateDocument } from '@/services/mockAi';
import { extractTextFromImage } from '@/services/ocr/ocrService';
import type { OcrResult } from '@/services/ocr/ocr.types';

const PRIVACY_MESSAGE =
  'Mock mode stays on device. Real Gemini analysis only sends pasted text or a selected image after confirmation, and saved summaries stay local unless cloud sync is added later.';
const IMAGE_PRIVACY_MESSAGE =
  'Images stay on your device in mock OCR mode. If you use Gemini image analysis, the selected image is sent online only after confirmation.';
const DOCUMENT_IMAGE_OCR_NOTE =
  'Mock OCR is still available. If you select a photo and use mock mode, Japan Daily Buddy will create sample extracted Japanese text locally.';
const GEMINI_CONFIRMATION_MESSAGE =
  'This will send only your pasted Japanese text to Gemini AI for analysis. Please do not include sensitive information unless you are comfortable.';
const GEMINI_IMAGE_CONFIRMATION_MESSAGE =
  'This will send your selected document image to Gemini AI for analysis. Please avoid uploading sensitive documents unless you are comfortable.';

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
  const { value: aiSettings } = useAiSettings();
  const { value: userProfile } = useUserProfile();
  const { addAiHistoryItem } = useAiHistory();
  const {
    canUseTextAi,
    canUseImageAi,
    incrementTextUsage,
    incrementImageUsage,
    getRemainingTextRequests,
    getRemainingImageRequests,
  } = useAiUsageLimits();
  const [japaneseText, setJapaneseText] = useState('');
  const [selectedImage, setSelectedImage] = useState<SelectedImage | null>(null);
  const [activeInputMode, setActiveInputMode] = useState<'text' | 'image'>('text');
  const [languageMode, setLanguageMode] = useState<DocumentLanguageMode>('english');
  const [documentType, setDocumentType] = useState<DocumentType>('cityHall');
  const [result, setResult] = useState<DocumentAiResult | null>(null);
  const [analysisSource, setAnalysisSource] = useState<'mock' | 'gemini-text' | 'gemini-image' | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [status, setStatus] = useState<
    'idle' | 'ocrLoading' | 'loading' | 'geminiLoading' | 'saved' | 'duplicate'
  >('idle');
  const [mockError, setMockError] = useState<string | null>(null);
  const [geminiError, setGeminiError] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const {
    isSaving,
    error: savedSummaryError,
    saveDocumentSummary,
  } = useSavedDocumentSummaries();
  const beginnerMode = userProfile?.beginnerMode ?? true;
  const realAiEnabled = aiSettings.realAiEnabled;
  const requireConfirmationBeforeSending = aiSettings.requireConfirmationBeforeSending;
  const geminiBackendAvailable = canUseGeminiBackend();

  const getCurrentSourceText = () => japaneseText.trim() || ocrResult?.extractedText || '';
  const getSaveInputPreview = () =>
    result?.extractedText?.trim() ||
    ocrResult?.extractedText?.trim() ||
    japaneseText.trim() ||
    '';

  const handleGenerate = async () => {
    let sourceText = japaneseText.trim();

    if (!sourceText && selectedImage) {
      setInputError(null);
      setMockError(null);
      setOcrError(null);
      setStatus('ocrLoading');

      try {
        const nextOcrResult = await extractTextFromImage({
          sourceModule: 'document',
          imageUri: selectedImage.uri,
          documentType,
        });
        setOcrResult(nextOcrResult);
        sourceText = nextOcrResult.extractedText;
      } catch {
        setStatus('idle');
        setOcrError('Mock OCR could not read this image. Please try again or paste text manually.');
        return;
      }
    }

    if (!sourceText) {
      setInputError('Paste Japanese text or choose a document photo first.');
      setResult(null);
      return;
    }

    setInputError(null);
    setMockError(null);
    setGeminiError(null);
    setStatus('loading');

    try {
      const nextResult = mockTranslateDocument({
        japaneseText: sourceText,
        languageMode,
        documentType,
      });

      setResult(nextResult);
      setAnalysisSource('mock');
      void addAiHistoryItem({
        sourceModule: 'document',
        resultSource: ocrResult ? 'mockOcr' : 'mock',
        title: `Document helper: ${DOCUMENT_TYPE_LABELS[documentType]}`,
        inputPreview: sourceText.slice(0, 120),
        resultPreview: nextResult.simpleSummary.slice(0, 160),
        warnings: nextResult.warnings.slice(0, 3),
        disclaimer: nextResult.disclaimer,
      });
      setStatus('idle');
    } catch {
      setStatus('idle');
      setMockError('Mock document help could not create a result. Please try again.');
    }
  };

  const handleGenerateGemini = async () => {
    if (!geminiBackendAvailable) {
      setGeminiError(
        'Gemini AI is not configured in this build yet. Use mock mode, or set EXPO_PUBLIC_AI_BACKEND_URL / EXPO_PUBLIC_SUPABASE_FUNCTIONS_URL and restart.',
      );
      return;
    }

    if (!canUseTextAi()) {
      setGeminiError(AI_USAGE_LIMIT_REACHED_MESSAGE);
      return;
    }

    const sourceText = japaneseText.trim();

    if (!sourceText) {
      setInputError('Paste Japanese text first to use Gemini AI.');
      return;
    }

    setInputError(null);
    setMockError(null);
    setGeminiError(null);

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
      const nextResult = await summarizeDocumentWithGemini({
        text: sourceText,
        languageMode,
        documentType,
      });

      setResult(nextResult);
      setAnalysisSource('gemini-text');
      const didCount = await incrementTextUsage();
      if (!didCount) {
        setGeminiError('Gemini AI usage could not be updated. Please try again.');
      }
      void addAiHistoryItem({
        sourceModule: 'document',
        resultSource: 'geminiText',
        title: `Document helper: ${DOCUMENT_TYPE_LABELS[documentType]}`,
        inputPreview: sourceText.slice(0, 120),
        resultPreview: nextResult.simpleSummary.slice(0, 160),
        warnings: nextResult.warnings.slice(0, 3),
        disclaimer: nextResult.disclaimer,
      });
      setStatus('idle');
    } catch (caughtError) {
      setStatus('idle');
      setGeminiError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Gemini AI could not analyze this document right now.',
      );
    }
  };

  const handleGenerateGeminiImage = async () => {
    if (!realAiEnabled || !geminiBackendAvailable) {
      setGeminiError(
        'Gemini AI is not enabled in settings or not configured in this build yet.',
      );
      return;
    }

    if (!canUseImageAi()) {
      setGeminiError(AI_USAGE_LIMIT_REACHED_MESSAGE);
      return;
    }

    const image = selectedImage;
    if (!image) {
      setInputError('Choose a document photo first.');
      return;
    }

    if (!image.base64) {
      setMediaError('This image could not be prepared for Gemini AI. Please choose another photo.');
      return;
    }

    setInputError(null);
    setMockError(null);
    setGeminiError(null);

    if (requireConfirmationBeforeSending) {
      const confirmed = await confirmGeminiImageSend();
      if (!confirmed) return;
    }

    if (!(await isGeminiNetworkAvailable())) {
      setGeminiError('You appear to be offline. Please reconnect and try again, or use mock mode.');
      return;
    }

    setStatus('geminiLoading');

    try {
      const nextResult = await analyzeDocumentImageWithGemini({
        imageBase64: image.base64,
        mimeType: normalizeMimeType(image.mimeType),
        documentType,
        languageMode,
      });

      setResult(nextResult);
      setAnalysisSource('gemini-image');
      setOcrResult(null);
      const didCount = await incrementImageUsage();
      if (!didCount) {
        setGeminiError('Gemini AI usage could not be updated. Please try again.');
      }
      void addAiHistoryItem({
        sourceModule: 'document',
        resultSource: 'geminiImage',
        title: `Document helper: ${DOCUMENT_TYPE_LABELS[documentType]}`,
        inputPreview: selectedImage.fileName?.slice(0, 120) || 'Selected document image',
        resultPreview: nextResult.simpleSummary.slice(0, 160),
        warnings: nextResult.warnings.slice(0, 3),
        disclaimer: nextResult.disclaimer,
      });
      setStatus('idle');
    } catch (caughtError) {
      setStatus('idle');
      setGeminiError(
        caughtError instanceof Error
          ? caughtError.message
          : 'Gemini AI could not analyze this document image right now.',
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
        'Send text to Gemini AI?',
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

  function confirmGeminiImageSend() {
    return new Promise<boolean>((resolve) => {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.confirm === 'function') {
        resolve(window.confirm(GEMINI_IMAGE_CONFIRMATION_MESSAGE));
        return;
      }

      Alert.alert(
        'Send document image to Gemini AI?',
        GEMINI_IMAGE_CONFIRMATION_MESSAGE,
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

  function normalizeMimeType(value?: string) {
    if (value === 'image/png' || value === 'image/webp') return value;
    return 'image/jpeg';
  }

  const handleSave = async () => {
    if (!result) return;
    const sourceText = getSaveInputPreview();

    const saveResult = await saveDocumentSummary({
      documentType,
      inputPreview: sourceText.slice(0, 120),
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
    setSelectedImage(clearSelectedImage());
    setActiveInputMode('text');
    setResult(null);
    setAnalysisSource(null);
    setOcrResult(null);
    setInputError(null);
    setMockError(null);
    setGeminiError(null);
    setMediaError(null);
    setOcrError(null);
    setStatus('idle');
  };

  const handlePickImage = async () => {
    setMediaError(null);
    setStatus('idle');

    const result = await pickImageFromLibrary();

    if (result.error) {
      setMediaError(result.error);
      return;
    }

    if (result.image) {
      setSelectedImage(result.image);
      setActiveInputMode('image');
      setResult(null);
      setAnalysisSource(null);
      setOcrResult(null);
      setInputError(null);
      setOcrError(null);
    }
  };

  const handleTakePhoto = async () => {
    setMediaError(null);
    setStatus('idle');

    const result = await takePhotoWithCamera();

    if (result.error) {
      setMediaError(result.error);
      return;
    }

    if (result.image) {
      setSelectedImage(result.image);
      setActiveInputMode('image');
      setResult(null);
      setAnalysisSource(null);
      setOcrResult(null);
      setInputError(null);
      setOcrError(null);
    }
  };

  const handleClearImage = () => {
    setSelectedImage(clearSelectedImage());
    setActiveInputMode('text');
    setMediaError(null);
    setOcrResult(null);
    setOcrError(null);
    setResult(null);
    setAnalysisSource(null);
    setStatus('idle');
  };

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Document Helper
        </Text>
        <Text style={styles.screenSubtitle}>
          {beginnerMode
            ? 'Paste Japanese document text and get a simple mock summary.'
            : 'Paste Japanese document text and get a simple mock summary by default. Gemini AI is optional and only works after you enable it in Settings and confirm each send.'}
        </Text>
      </View>

      <InfoBanner
        title={beginnerMode ? 'Private mock MVP' : 'Private mock MVP'}
        description={
          beginnerMode
            ? 'Mock mode stays on your device. You can add online AI later if you want.'
            : PRIVACY_MESSAGE
        }
      />

      {mockError ? <InfoBanner variant="danger" title="Document helper problem" description={mockError} /> : null}

      {mediaError ? <InfoBanner variant="warning" title="Photo input problem" description={mediaError} /> : null}

      {ocrError ? <InfoBanner variant="warning" title="Mock OCR problem" description={ocrError} /> : null}

      {geminiError ? <InfoBanner variant="danger" title="Gemini AI problem" description={geminiError} /> : null}

      {savedSummaryError ? (
        <InfoBanner variant="danger" title="Saved summary problem" description={savedSummaryError} />
      ) : null}

      {realAiEnabled ? (
        <InfoBanner
          variant="success"
          title="Real AI available"
          description={
            requireConfirmationBeforeSending
              ? beginnerMode
                ? 'Mock mode is still the default. Use Gemini only when you want extra help.'
                : 'Mock mode is still the default. You can use Gemini for pasted text or selected images after confirming each send.'
              : beginnerMode
                ? 'Mock mode is still the default. Use Gemini only when you want extra help.'
                : 'Mock mode is still the default. Gemini can analyze pasted text or selected images without a confirmation prompt in your current settings.'
          }
        />
      ) : null}

      {realAiEnabled ? (
        <>
          <InfoBanner
            title="Text will be sent online"
            description={
              beginnerMode
                ? 'Gemini can analyze pasted text or selected images after confirmation.'
                : 'Gemini AI can analyze pasted text or selected images after confirmation.'
            }
          />
          <InfoBanner
            title="Mock OCR stays local"
            description={
              beginnerMode
                ? 'Document photos stay on your device in mock OCR mode.'
                : 'Document photos are still handled locally in mock OCR mode.'
            }
          />
        </>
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
          description={
            beginnerMode
              ? 'Use this for simple notices, bills, forms, and delivery slips.'
              : 'Use this for city hall notices, apartment letters, bills, clinic forms, work or school notices, delivery slips, bank or insurance notices, and more.'
          }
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
              setActiveInputMode('text');
              setInputError(null);
              setOcrError(null);
              setOcrResult(null);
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
              onPress={() => void handleGenerate()}
              disabled={status === 'loading' || status === 'ocrLoading' || status === 'geminiLoading'}
              style={styles.actionButton}>
              {status === 'ocrLoading'
                ? 'Reading mock OCR…'
                : status === 'loading'
                ? 'Creating mock result…'
                : 'Summarize document'}
            </AppButton>
            <AppButton
              variant="outline"
              accessibilityHint="Clears the document input and mock result"
              onPress={handleClear}
              style={styles.actionButton}>
              Clear
            </AppButton>
          </View>

          {realAiEnabled ? (
            <View style={styles.realAiSection}>
            <AppButton
              variant="secondary"
              fullWidth
              accessibilityHint="Sends pasted Japanese text to Gemini AI after confirmation"
              onPress={() => void handleGenerateGemini()}
                disabled={
                !realAiEnabled ||
                !geminiBackendAvailable ||
                  status === 'geminiLoading' ||
                  status === 'loading' ||
                  status === 'ocrLoading' ||
                  !japaneseText.trim()
                }>
                {status === 'geminiLoading' ? 'Sending to Gemini…' : 'Use real AI'}
              </AppButton>
              <Text style={styles.usageText}>
                Gemini text requests left today: {getRemainingTextRequests()}
              </Text>
            </View>
          ) : null}
        </AppCard>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Photo input"
          description="Choose or take a document photo for a mock-only explanation."
        />
        <AppCard style={styles.formCard}>
          <InfoBanner title="OCR not enabled yet" description={DOCUMENT_IMAGE_OCR_NOTE} />
          <InfoBanner
            title="Using mock OCR"
            description="If you use a photo without pasted text, Japan Daily Buddy will create sample extracted Japanese text locally."
          />
          <InfoBanner title="Image privacy" description={IMAGE_PRIVACY_MESSAGE} />

          <View style={styles.actionRow}>
            <AppButton
              variant="outline"
              accessibilityHint="Opens the photo library to choose a document image"
              onPress={() => void handlePickImage()}
              style={styles.actionButton}>
              Choose document photo
            </AppButton>
            <AppButton
              variant="outline"
              accessibilityHint="Opens the camera to take a document photo"
              onPress={() => void handleTakePhoto()}
              style={styles.actionButton}>
              Take document photo
            </AppButton>
          </View>

          {selectedImage ? (
            <View style={styles.previewBlock}>
              <Image
                source={{ uri: selectedImage.uri }}
                accessibilityLabel="Selected document photo preview"
                style={styles.imagePreview}
              />
              <Text style={styles.helperText}>
                Selected from {selectedImage.source === 'camera' ? 'camera' : 'photo library'}.
                Mock sample text will be used until OCR is added.
              </Text>
              {realAiEnabled ? (
                <View style={styles.geminiActionBlock}>
                  <AppButton
                    variant="secondary"
                    fullWidth
                    accessibilityHint="Sends the selected document image to Gemini AI after confirmation"
                    onPress={() => void handleGenerateGeminiImage()}
                    disabled={status === 'geminiLoading' || !selectedImage.base64}>
                    {status === 'geminiLoading'
                      ? 'Sending image to Gemini…'
                      : 'Use Gemini AI image analysis'}
                  </AppButton>
                  <Text style={styles.usageText}>
                    Gemini image requests left today: {getRemainingImageRequests()}
                  </Text>
                </View>
              ) : null}
              <AppButton
                variant="outline"
                accessibilityHint="Removes the selected document photo"
                onPress={handleClearImage}>
                Clear selected photo
              </AppButton>
            </View>
          ) : null}
        </AppCard>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title={
            analysisSource === 'gemini-image'
              ? 'Gemini AI image result'
              : analysisSource === 'gemini-text'
              ? 'Gemini AI result'
              : ocrResult
              ? 'Mock OCR result'
              : 'Mock result'
          }
          description="This result is sample guidance only, not an official translation."
        />
        {status === 'loading' ? (
          <AppCard style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Creating mock summary…</Text>
          </AppCard>
        ) : null}

        {status === 'geminiLoading' ? (
          <AppCard style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>
              {analysisSource === 'gemini-image' ? 'Sending image to Gemini AI…' : 'Sending text to Gemini AI…'}
            </Text>
          </AppCard>
        ) : null}

        {status === 'ocrLoading' ? (
          <AppCard style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Reading image with mock OCR…</Text>
          </AppCard>
        ) : null}

        {ocrResult ? (
          <AppCard style={styles.resultCard}>
            <Text style={styles.cardTitle}>Extracted text preview</Text>
            <Text style={styles.helperText}>
              Mock OCR • {Math.round(ocrResult.confidence * 100)}% confidence • {ocrResult.language}
            </Text>
            <Text selectable style={styles.cardDescription}>
              {ocrResult.extractedText}
            </Text>
          </AppCard>
        ) : null}

        {!result && status !== 'loading' && status !== 'ocrLoading' && status !== 'geminiLoading' ? (
          <EmptyState
            title="No document result yet."
            description="Paste Japanese text or choose a photo, choose the options, then summarize the document."
          />
        ) : null}

        {result ? (
          <View style={styles.resultList}>
            <InfoBanner
              variant={analysisSource?.startsWith('gemini') ? 'success' : 'warning'}
              title={
                analysisSource === 'gemini-image'
                  ? 'Gemini AI image result'
                  : analysisSource === 'gemini-text'
                  ? 'Gemini AI result'
                  : ocrResult
                  ? 'Mock OCR result'
                  : 'Mock result'
              }
              description={
                analysisSource === 'gemini-image'
                  ? 'This result came from Gemini after you confirmed sending the selected image.'
                  : analysisSource === 'gemini-text'
                  ? 'This result came from Gemini after you confirmed sending pasted text.'
                  : ocrResult
                  ? 'This result was created locally with mock OCR.'
                  : 'This result was created locally with mock data.'
              }
            />
            <ResultCard title="Detected language" body={result.detectedLanguage} />
            {result.extractedText ? <ResultCard title="Extracted text" body={result.extractedText} /> : null}
            <ResultCard title="Simple summary" body={result.simpleSummary} />
            <ResultCard title="Translation" body={result.translation} />

            <AppCard style={styles.resultCard}>
              <Text style={styles.cardTitle}>Important fields</Text>
              {result.importantFields.map((field) => (
                <View key={`${field.label}-${field.value}`} style={styles.fieldRow}>
                  <Text style={styles.fieldRowLabel}>{field.label}</Text>
                  <Text selectable style={styles.cardDescription}>{field.value}</Text>
                  {field.explanation ? (
                    <Text style={styles.fieldExplanation}>{field.explanation}</Text>
                  ) : null}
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
              accessibilityHint="Saves this document summary locally"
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
  geminiActionBlock: {
    gap: Spacing.xs,
  },
  realAiSection: {
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  usageText: {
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
  previewBlock: {
    gap: Spacing.md,
  },
  imagePreview: {
    width: '100%',
    height: 220,
    backgroundColor: Colors.light.background,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.light.border,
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
  fieldExplanation: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 18,
  },
});
