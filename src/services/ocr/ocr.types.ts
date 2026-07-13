import type { DocumentType } from '@/modules/document/document.types';

export type OcrSourceModule = 'document' | 'grocery';

export type GroceryOcrScenario = 'onigiri' | 'bento' | 'instantRamen' | 'snack';

export type OcrResult = {
  id: string;
  sourceModule: OcrSourceModule;
  imageUri: string;
  extractedText: string;
  confidence: number;
  language: string;
  createdAt: string;
};

export type ExtractTextFromImageParams = {
  sourceModule: OcrSourceModule;
  imageUri: string;
  documentType?: DocumentType;
  groceryScenario?: GroceryOcrScenario;
};
