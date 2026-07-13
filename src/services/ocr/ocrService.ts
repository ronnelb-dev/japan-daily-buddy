import { mockExtractDocumentText, mockExtractGroceryLabelText } from '@/services/ocr/mockOcr';
import type { ExtractTextFromImageParams, OcrResult } from '@/services/ocr/ocr.types';

export async function extractTextFromImage(
  params: ExtractTextFromImageParams,
): Promise<OcrResult> {
  if (params.sourceModule === 'document') {
    return mockExtractDocumentText(params.imageUri, params.documentType);
  }

  return mockExtractGroceryLabelText(params.imageUri, params.groceryScenario);
}
