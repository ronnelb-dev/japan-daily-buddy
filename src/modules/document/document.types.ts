export type DocumentType =
  | 'cityHall'
  | 'apartment'
  | 'bill'
  | 'clinic'
  | 'work'
  | 'school'
  | 'delivery'
  | 'other';

export type DocumentLanguageMode = 'english' | 'taglish';

export type DocumentImportantField = {
  label: string;
  value: string;
  explanation?: string;
};

export type DocumentAiResult = {
  detectedLanguage: string;
  extractedText?: string;
  simpleSummary: string;
  translation: string;
  importantFields: DocumentImportantField[];
  suggestedAction: string;
  warnings: string[];
  disclaimer: string;
};

export type MockTranslateDocumentRequest = {
  japaneseText: string;
  languageMode: DocumentLanguageMode;
  documentType: DocumentType;
};

export type SavedDocumentSummary = {
  id: string;
  documentType: DocumentType;
  inputPreview: string;
  simpleSummary: string;
  translation: string;
  importantFields: DocumentImportantField[];
  suggestedAction: string;
  warnings: string[];
  disclaimer: string;
  languageMode: DocumentLanguageMode;
  createdAt: string;
};
