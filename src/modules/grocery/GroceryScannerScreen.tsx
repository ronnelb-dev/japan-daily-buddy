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
import { COPY } from '@/constants/copy';
import { toFriendlyErrorMessage } from '@/utils/friendlyMessages';
import { useAiSettings } from '@/hooks/useAiSettings';
import { useAiHistory } from '@/hooks/useAiHistory';
import { useAiUsageLimits } from '@/hooks/useAiUsageLimits';
import { useSavedGroceryScans } from '@/hooks/useSavedGroceryScans';
import type {
  GroceryConcern,
  GroceryLabelAnalysisResult,
  GroceryLanguageMode,
} from '@/modules/grocery/grocery.types';
import {
  clearSelectedImage,
  pickImageFromLibrary,
  takePhotoWithCamera,
  type SelectedImage,
} from '@/services/media/imagePickerService';
import {
  analyzeGroceryImageWithGemini,
  analyzeGroceryLabelWithGemini,
  canUseGeminiBackend,
  isGeminiNetworkAvailable,
} from '@/services/api/aiClient';
import { mockAnalyzeGroceryLabel } from '@/services/mockAi';
import { extractTextFromImage } from '@/services/ocr/ocrService';
import type { OcrResult } from '@/services/ocr/ocr.types';

const SAFETY_MESSAGE = COPY.disclaimers.grocery;
const IMAGE_PRIVACY_MESSAGE = `${COPY.privacy.mockMode} Local photo reading creates sample text. If you choose Gemini image analysis, ${COPY.privacy.imageOnline.toLowerCase()}`;
const GROCERY_IMAGE_OCR_NOTE =
  'Sample photo reading is available. Without Gemini image help, Japan Daily Buddy creates sample label text on your device.';
const GEMINI_CONFIRMATION_MESSAGE = COPY.ai.confirmationText;
const GEMINI_IMAGE_CONFIRMATION_MESSAGE = COPY.ai.confirmationImage;
const GROCERY_DISCLAIMER = COPY.disclaimers.grocery;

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
  vegetarianConcern: 'Vegetarian concern',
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
  'vegetarianConcern',
  'expirationDate',
  'cookingInstructions',
];

export function GroceryScannerScreen() {
  const router = useRouter();
  const { value: aiSettings } = useAiSettings();
  const { addAiHistoryItem } = useAiHistory();
  const {
    canUseTextAi,
    canUseImageAi,
    incrementTextUsage,
    incrementImageUsage,
    getRemainingTextRequests,
    getRemainingImageRequests,
  } = useAiUsageLimits();
  const [labelText, setLabelText] = useState('');
  const [selectedImage, setSelectedImage] = useState<SelectedImage | null>(null);
  const [activeInputMode, setActiveInputMode] = useState<'text' | 'image'>('text');
  const [languageMode, setLanguageMode] = useState<GroceryLanguageMode>('english');
  const [selectedConcerns, setSelectedConcerns] = useState<GroceryConcern[]>([]);
  const [result, setResult] = useState<GroceryLabelAnalysisResult | null>(null);
  const [analysisSource, setAnalysisSource] = useState<'mock' | 'gemini-text' | 'gemini-image' | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [mockError, setMockError] = useState<string | null>(null);
  const [geminiError, setGeminiError] = useState<string | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [status, setStatus] = useState<
    'idle' | 'ocrLoading' | 'loading' | 'geminiLoading' | 'saved' | 'duplicate'
  >('idle');
  const { isSaving, error: savedScanError, saveGroceryScan } = useSavedGroceryScans();
  const realAiEnabled = aiSettings.realAiEnabled;
  const requireConfirmationBeforeSending = aiSettings.requireConfirmationBeforeSending;
  const geminiBackendAvailable = canUseGeminiBackend();

  const normalizeMimeType = (mimeType?: string) => {
    if (mimeType === 'image/jpeg' || mimeType === 'image/png' || mimeType === 'image/webp') {
      return mimeType;
    }

    return 'image/jpeg';
  };

  const getSaveInputPreview = () =>
    result?.extractedText?.trim() ||
    ocrResult?.extractedText?.trim() ||
    labelText.trim() ||
    selectedImage?.fileName?.trim() ||
    '';

  const toggleConcern = (concern: GroceryConcern) => {
    setSelectedConcerns((currentConcerns) =>
      currentConcerns.includes(concern)
        ? currentConcerns.filter((item) => item !== concern)
        : [...currentConcerns, concern],
    );
    setStatus('idle');
  };

  const handleAnalyze = async () => {
    let sourceText = labelText.trim();

    if (!sourceText && selectedImage) {
      setInputError(null);
      setMockError(null);
      setOcrError(null);
      setStatus('ocrLoading');

      try {
        const nextOcrResult = await extractTextFromImage({
          sourceModule: 'grocery',
          imageUri: selectedImage.uri,
        });
        setOcrResult(nextOcrResult);
        sourceText = nextOcrResult.extractedText;
      } catch {
        setStatus('idle');
        setOcrError('This label photo could not be read. Please try again or paste the text manually.');
        return;
      }
    }

    if (!sourceText) {
      setInputError('Paste Japanese label text or choose a label photo first.');
      setResult(null);
      return;
    }

    setInputError(null);
    setMockError(null);
    setGeminiError(null);
    setStatus('loading');

    try {
      const nextResult = mockAnalyzeGroceryLabel({
        japaneseText: sourceText,
        languageMode,
        concerns: selectedConcerns,
      });

      setResult(nextResult);
      setAnalysisSource('mock');
      void addAiHistoryItem({
        sourceModule: 'grocery',
        resultSource: ocrResult ? 'mockOcr' : 'mock',
        title: `Grocery label: ${nextResult.productType || 'Mock result'}`,
        inputPreview: sourceText.slice(0, 120),
        resultPreview: nextResult.simpleExplanation.slice(0, 160),
        warnings: nextResult.warnings.slice(0, 3),
        disclaimer: nextResult.disclaimer,
      });
      setStatus('idle');
    } catch {
      setStatus('idle');
      setMockError('Mock grocery label help could not create a result. Please try again.');
    }
  };

  const handleAnalyzeGemini = async () => {
    if (!realAiEnabled || !geminiBackendAvailable) {
      setGeminiError(COPY.ai.unavailable);
      return;
    }

    if (!canUseTextAi()) {
      setGeminiError(AI_USAGE_LIMIT_REACHED_MESSAGE);
      return;
    }

    let sourceText = labelText.trim();

    if (!sourceText && selectedImage) {
      setInputError(null);
      setMockError(null);
      setOcrError(null);
      setStatus('ocrLoading');

      try {
        const nextOcrResult = await extractTextFromImage({
          sourceModule: 'grocery',
          imageUri: selectedImage.uri,
        });
        setOcrResult(nextOcrResult);
        sourceText = nextOcrResult.extractedText;
      } catch {
        setStatus('idle');
        setOcrError('This label photo could not be read. Please try again or paste the text manually.');
        return;
      }
    }

    if (!sourceText) {
      setInputError('Paste Japanese label text first to use Gemini AI.');
      setResult(null);
      return;
    }

    if (requireConfirmationBeforeSending) {
      const confirmed = await confirmGeminiSend();
      if (!confirmed) return;
    }

    if (!(await isGeminiNetworkAvailable())) {
      setGeminiError(COPY.ai.offline);
      return;
    }

    setInputError(null);
    setMockError(null);
    setGeminiError(null);
    setStatus('geminiLoading');

    try {
      const nextResult = await analyzeGroceryLabelWithGemini({
        text: sourceText,
        languageMode,
        concerns: selectedConcerns,
      });

      setResult(nextResult);
      setAnalysisSource('gemini-text');
      const didCount = await incrementTextUsage();
      if (!didCount) {
        setGeminiError('Your result is ready, but usage information could not be updated. Please try again later.');
      }
      void addAiHistoryItem({
        sourceModule: 'grocery',
        resultSource: 'geminiText',
        title: `Grocery label: ${nextResult.productType || 'Gemini result'}`,
        inputPreview: sourceText.slice(0, 120),
        resultPreview: nextResult.simpleExplanation.slice(0, 160),
        warnings: nextResult.warnings.slice(0, 3),
        disclaimer: nextResult.disclaimer,
      });
      setStatus('idle');
    } catch (caughtError) {
      setStatus('idle');
      setGeminiError(
        toFriendlyErrorMessage(caughtError, 'Gemini AI could not analyze this grocery label. Please try again or use mock mode.'),
      );
    }
  };

  const handleAnalyzeGeminiImage = async () => {
    if (!realAiEnabled || !geminiBackendAvailable) {
      setGeminiError(COPY.ai.unavailable);
      return;
    }

    if (!canUseImageAi()) {
      setGeminiError(AI_USAGE_LIMIT_REACHED_MESSAGE);
      return;
    }

    const image = selectedImage;
    if (!image) {
      setInputError('Choose a grocery label photo first.');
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
      setGeminiError(COPY.ai.offline);
      return;
    }

    setStatus('geminiLoading');

    try {
      const nextResult = await analyzeGroceryImageWithGemini({
        imageBase64: image.base64,
        mimeType: normalizeMimeType(image.mimeType),
        languageMode,
        concerns: selectedConcerns,
      });

      setResult(nextResult);
      setAnalysisSource('gemini-image');
      setOcrResult(null);
      const didCount = await incrementImageUsage();
      if (!didCount) {
        setGeminiError('Your result is ready, but usage information could not be updated. Please try again later.');
      }
      void addAiHistoryItem({
        sourceModule: 'grocery',
        resultSource: 'geminiImage',
        title: `Grocery label: ${nextResult.productType || 'Gemini result'}`,
        inputPreview: selectedImage.fileName?.slice(0, 120) || 'Selected grocery image',
        resultPreview: nextResult.simpleExplanation.slice(0, 160),
        warnings: nextResult.warnings.slice(0, 3),
        disclaimer: nextResult.disclaimer,
      });
      setStatus('idle');
    } catch (caughtError) {
      setStatus('idle');
      setGeminiError(
        toFriendlyErrorMessage(caughtError, 'Gemini AI could not analyze this grocery label image. Please try again or use mock mode.'),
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
        'Send image to Gemini AI?',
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

  const handleSave = async () => {
    if (!result) return;
    const sourceText = getSaveInputPreview();

    const saveResult = await saveGroceryScan({
      inputPreview: sourceText.slice(0, 120),
      productType: result.productType,
      extractedText: result.extractedText,
      simpleExplanation: result.simpleExplanation,
      ingredientsSummary: result.ingredientsSummary,
      allergenWarnings: result.allergenWarnings,
      dietaryWarnings: result.dietaryWarnings,
      expirationInfo: result.expirationInfo,
      storageInfo: result.storageInfo,
      cookingInstructions: result.cookingInstructions,
      suggestedAction: result.suggestedAction,
      warnings: result.warnings,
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
      setGeminiError(null);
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
      setGeminiError(null);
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
    setGeminiError(null);
    setStatus('idle');
  };

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Grocery Label Scanner
        </Text>
        <Text style={styles.screenSubtitle}>
          Paste Japanese grocery, conbini, or food label text, or choose a photo for sample reading or Gemini image help.
        </Text>
      </View>

      <InfoBanner title="Mock label help" description={SAFETY_MESSAGE} />
      {realAiEnabled ? (
        <InfoBanner
          title="Gemini requests use online processing"
          description={
            requireConfirmationBeforeSending
              ? 'Gemini sends pasted text or a selected image online only after you confirm each request.'
              : 'Gemini sends pasted text or a selected image online when you tap a Gemini action. Your current setting does not show a separate confirmation.'
          }
        />
      ) : null}
      {realAiEnabled && !geminiBackendAvailable ? (
        <InfoBanner variant="warning" title="Gemini AI is unavailable" description={COPY.ai.unavailable} />
      ) : null}
      <InfoBanner title="Image privacy" description={IMAGE_PRIVACY_MESSAGE} />

      {mockError ? <InfoBanner variant="danger" title="Grocery helper problem" description={mockError} /> : null}
      {geminiError ? <InfoBanner variant="danger" title="Gemini AI problem" description={geminiError} /> : null}

      {mediaError ? <InfoBanner variant="warning" title="Photo input problem" description={mediaError} /> : null}

      {ocrError ? <InfoBanner variant="warning" title="Photo reading problem" description={ocrError} /> : null}

      {savedScanError ? (
        <InfoBanner variant="danger" title="Saved grocery problem" description={savedScanError} />
      ) : null}

      {status === 'saved' ? (
        <InfoBanner
          variant="success"
          title="Grocery scan saved"
          description={`You can find this ${analysisSource?.startsWith('gemini') ? 'Gemini result' : 'sample label explanation'} in the Saved tab.`}
        />
      ) : null}

      {status === 'duplicate' ? (
        <InfoBanner
          variant="warning"
          title="Already saved"
          description={`This ${analysisSource?.startsWith('gemini') ? 'Gemini result' : 'sample grocery scan'} is already in your Saved tab.`}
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
              setActiveInputMode('text');
              setInputError(null);
              setOcrError(null);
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
              onPress={() => void handleAnalyze()}
              disabled={status === 'loading' || status === 'ocrLoading' || status === 'geminiLoading'}
              style={styles.actionButton}>
              {status === 'ocrLoading'
                ? 'Reading a sample photo…'
                : status === 'loading'
                ? 'Checking label…'
                : 'Analyze label'}
            </AppButton>
            {realAiEnabled ? (
              <View style={styles.geminiActionBlock}>
                <AppButton
                  variant="secondary"
                  accessibilityHint={
                    requireConfirmationBeforeSending
                      ? 'Asks before sending pasted Japanese grocery text to Gemini AI'
                      : 'Sends pasted Japanese grocery text to Gemini AI when tapped'
                  }
                  onPress={() => void handleAnalyzeGemini()}
                  disabled={
                    !geminiBackendAvailable ||
                    status === 'loading' ||
                    status === 'ocrLoading' ||
                    status === 'geminiLoading'
                  }
                  style={styles.actionButton}>
                  {status === 'geminiLoading' ? 'Sending to Gemini…' : 'Use Gemini AI'}
                </AppButton>
                <Text style={styles.usageText}>
                  Gemini text requests left today: {getRemainingTextRequests()}
                </Text>
              </View>
            ) : null}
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
          title="Photo input"
            description="Choose or take a label photo. Mock help stays on your device; Gemini image help is optional."
        />
        <AppCard style={styles.formCard}>
          <InfoBanner title="Sample photo reading available" description={GROCERY_IMAGE_OCR_NOTE} />
          <InfoBanner
            title="Using sample photo reading"
            description="Without Gemini image help, the app creates sample label text on your device."
          />
          <InfoBanner title="Image privacy" description={IMAGE_PRIVACY_MESSAGE} />

          <View style={styles.actionRow}>
            <AppButton
              variant="outline"
              accessibilityHint="Opens the photo library to choose a grocery label image"
              onPress={() => void handlePickImage()}
              style={styles.actionButton}>
              Choose grocery label photo
            </AppButton>
            <AppButton
              variant="outline"
              accessibilityHint="Opens the camera to take a grocery label photo"
              onPress={() => void handleTakePhoto()}
              style={styles.actionButton}>
              Take grocery label photo
            </AppButton>
          </View>

          {realAiEnabled ? (
            <>
              <AppButton
                variant="secondary"
                accessibilityHint={
                  requireConfirmationBeforeSending
                    ? 'Asks before sending the selected grocery label image to Gemini AI'
                    : 'Sends the selected grocery label image to Gemini AI when tapped'
                }
                onPress={() => void handleAnalyzeGeminiImage()}
                disabled={!geminiBackendAvailable || status === 'loading' || status === 'ocrLoading' || status === 'geminiLoading'}
                style={styles.actionButton}>
                {status === 'geminiLoading' ? 'Sending image to Gemini…' : 'Use Gemini AI'}
              </AppButton>
              <Text style={styles.usageText}>
                Gemini image requests left today: {getRemainingImageRequests()}
              </Text>
            </>
          ) : null}

          {selectedImage ? (
            <View style={styles.previewBlock}>
              <Image
                source={{ uri: selectedImage.uri }}
                accessibilityLabel="Selected grocery label photo preview"
                style={styles.imagePreview}
              />
              <Text style={styles.helperText}>
                Selected from {selectedImage.source === 'camera' ? 'camera' : 'photo library'}.
                Sample photo reading stays local. Gemini image help sends this photo online when you choose it, with a separate prompt when confirmation is enabled.
              </Text>
              <AppButton
                variant="outline"
                accessibilityHint="Removes the selected grocery label photo"
                onPress={handleClearImage}>
                Clear selected photo
              </AppButton>
            </View>
          ) : null}
        </AppCard>
      </View>

      <View style={styles.section}>
        <SectionHeader
          title={analysisSource === 'gemini-image' ? COPY.ai.geminiImageResult : analysisSource === 'gemini-text' ? COPY.ai.geminiResult : COPY.ai.mockResult}
          description="This result is sample guidance only, not a medical or official food safety check."
        />

        {status === 'loading' ? (
          <AppCard style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Creating mock label explanation…</Text>
          </AppCard>
        ) : null}

        {status === 'ocrLoading' ? (
          <AppCard style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Reading the label on this device…</Text>
          </AppCard>
        ) : null}

        {status === 'geminiLoading' ? (
          <AppCard style={styles.loadingCard}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Sending to Gemini AI…</Text>
          </AppCard>
        ) : null}

        {ocrResult ? (
          <AppCard style={styles.resultCard}>
            <Text style={styles.cardTitle}>Extracted label text preview</Text>
            <Text style={styles.helperText}>
              Mock photo reading • {Math.round(ocrResult.confidence * 100)}% confidence • {ocrResult.language}
            </Text>
            <Text selectable style={styles.cardDescription}>
              {ocrResult.extractedText}
            </Text>
          </AppCard>
        ) : null}

        {!result && status !== 'loading' && status !== 'ocrLoading' && status !== 'geminiLoading' ? (
          <EmptyState
            title="No grocery result yet."
            description="Paste label text or choose a photo to get a simple explanation. Always check the actual label too."
          />
        ) : null}

        {result ? (
          <View style={styles.resultList}>
            <InfoBanner
              variant="success"
              title={analysisSource === 'gemini-image' ? COPY.ai.geminiImageResult : analysisSource === 'gemini-text' ? COPY.ai.geminiResult : COPY.ai.mockResult}
              description={
                analysisSource === 'gemini-text'
                  ? `This result came from Gemini using the pasted text${requireConfirmationBeforeSending ? ' after you confirmed the request' : ''}.`
                  : analysisSource === 'gemini-image'
                  ? `This result came from Gemini using the selected image${requireConfirmationBeforeSending ? ' after you confirmed the request' : ''}.`
                  : 'This result was created locally with mock data.'
              }
            />
            {result.extractedText ? (
              <AppCard style={styles.resultCard}>
                <Text style={styles.cardTitle}>Extracted text preview</Text>
                <Text selectable style={styles.cardDescription}>
                  {result.extractedText}
                </Text>
              </AppCard>
            ) : null}
            <ResultCard title="Product type" body={result.productType} />
            <ResultCard title="Simple explanation" body={result.simpleExplanation} />
            <ResultCard title="Ingredients summary" body={result.ingredientsSummary} />
            <ListResultCard title="Allergy warnings" items={result.allergenWarnings} />
            <ListResultCard title="Dietary warnings" items={result.dietaryWarnings} />
            <ResultCard title="Expiration info" body={result.expirationInfo} />
            <ResultCard title="Storage info" body={result.storageInfo} />
            <ResultCard title="Cooking instructions" body={result.cookingInstructions} />
            <ListResultCard title="Warnings" items={result.warnings} />
            <ResultCard title="Suggested action" body={result.suggestedAction} />
            <InfoBanner variant="warning" title="Disclaimer" description={result.disclaimer || GROCERY_DISCLAIMER} />

            <AppButton
              variant="secondary"
              fullWidth
              disabled={isSaving}
              accessibilityHint="Saves this grocery label explanation locally"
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
  geminiActionBlock: {
    gap: Spacing.xs,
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
  usageText: {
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
});
