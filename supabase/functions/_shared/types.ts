export type AiProviderName = 'gemini' | 'openai';

export type AiTaskName =
  | 'document-summary'
  | 'grocery-label'
  | 'conversation-help'
  | 'clinic-phrase'
  | 'work-phrase';

export type AiSafetyFields = {
  suggestedAction: string;
  warnings: string[];
  disclaimer: string;
};

export type StructuredJsonRequest = {
  systemInstruction: string;
  prompt: string;
  expectedJsonSchemaDescription: string;
  temperature?: number;
  imageBase64?: string;
  mimeType?: string;
};

export type StructuredJsonSuccess<T> = {
  ok: true;
  provider: AiProviderName;
  model: string;
  data: T;
};

export type StructuredJsonFailure = {
  ok: false;
  provider: AiProviderName;
  model: string;
  error: string;
};

export type StructuredJsonResponse<T> = StructuredJsonSuccess<T> | StructuredJsonFailure;

export type DocumentType =
  | 'cityHall'
  | 'apartment'
  | 'bill'
  | 'clinic'
  | 'work'
  | 'school'
  | 'delivery'
  | 'other';

export type DocumentLanguageMode = 'en' | 'taglish';

export type DocumentImportantField = {
  label: string;
  value: string;
  explanation: string;
};

export type DocumentSummaryRequest = {
  text: string;
  documentType: DocumentType;
  languageMode: 'english' | 'taglish';
};

export type DocumentImageRequest = {
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  documentType: DocumentType;
  languageMode: 'english' | 'taglish';
};

export type DocumentImageResponse = AiSafetyFields & {
  detectedLanguage: 'ja' | 'en' | 'unknown' | string;
  extractedText: string;
  simpleSummary: string;
  translation: string;
  importantFields: Array<{
    label: string;
    value: string;
    explanation: string;
  }>;
};

export type DocumentSummaryResponse = AiSafetyFields & {
  detectedLanguage: string;
  simpleSummary: string;
  translation: string;
  importantFields: Array<{
    label: string;
    value: string;
    explanation: string;
  }>;
};

export type GroceryLabelScenario =
  | 'onigiri'
  | 'bento'
  | 'instantRamen'
  | 'milkDrink'
  | 'snack'
  | 'frozenFood'
  | 'breadPastry'
  | 'sauceSeasoning';

export type GroceryConcern =
  | 'allergies'
  | 'pork'
  | 'alcohol'
  | 'caffeine'
  | 'spicyFood'
  | 'dairy'
  | 'seafood'
  | 'vegetarianConcern'
  | 'expirationDate'
  | 'cookingInstructions';

export type GroceryLanguageMode = 'en' | 'taglish';

export type GroceryLabelRequest = {
  text: string;
  languageMode: GroceryLanguageMode;
  concerns: GroceryConcern[];
};

export type GroceryLabelImageRequest = {
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  languageMode: 'english' | 'taglish';
  concerns: GroceryConcern[];
};

export type GroceryLabelResponse = AiSafetyFields & {
  productType: string;
  extractedText?: string;
  ingredientsSummary: string;
  allergenWarnings: string[];
  dietaryWarnings: string[];
  expirationInfo: string;
  storageInfo: string;
  cookingInstructions: string;
  simpleExplanation: string;
};

export type ConversationTone = 'polite' | 'casual' | 'verySimple';

export type ConversationHelpRequest = {
  situation: string;
  userMessage: string;
  tone: ConversationTone;
  languageMode: 'english' | 'taglish';
};

export type ConversationHelpResponse = AiSafetyFields & {
  japanesePhrase: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  suggestedReplies: string[];
  usageNotes: string[];
};

export type ClinicPhraseCategory =
  | 'symptoms'
  | 'appointment'
  | 'medicine'
  | 'insurance'
  | 'emergency'
  | 'generalHelp';

export type ClinicPhraseRequest = {
  situation: string;
  symptoms: string;
  languageMode: 'english' | 'taglish';
  urgencyLevel: 'normal' | 'urgent' | 'emergency';
};

export type ClinicPhraseResponse = AiSafetyFields & {
  japanesePhrase: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  doctorMayAsk: string[];
  suggestedReplies: string[];
  usageNotes: string[];
};

export type WorkPhraseCategory =
  | 'greetings'
  | 'instructions'
  | 'schedule'
  | 'customerService'
  | 'mistakes'
  | 'sickLeave'
  | 'workplaceManners'
  | 'jobSpecific';

export type WorkPoliteLevel = 'casual' | 'polite' | 'workplace';

export type WorkJobType = 'general' | 'conbini' | 'restaurant' | 'warehouse' | 'office';

export type WorkPhraseRequest = {
  situation: string;
  jobType: WorkJobType;
  tone: WorkPoliteLevel;
  languageMode: 'english' | 'taglish';
};

export type WorkPhraseResponse = AiSafetyFields & {
  japanesePhrase: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  usageNotes: string[];
  alternativePhrases: string[];
  managerMaySay: string[];
  suggestedReplies: string[];
};

export type GeminiProviderConfig = {
  apiKey: string;
  model?: string;
  fetchImpl?: typeof fetch;
};
