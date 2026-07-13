import type {
  ClinicPhraseRequest,
  ConversationHelpRequest,
  DocumentImageRequest,
  DocumentSummaryRequest,
  GroceryLabelImageRequest,
  GroceryLabelRequest,
  WorkPhraseRequest,
} from './types.ts';

function buildStrictJsonInstruction(schemaDescription: string) {
  return [
    'Return strict JSON only.',
    'Do not use markdown, code fences, or commentary.',
    'Do not include trailing commas or extra keys unless they are harmless.',
    'Keep the output beginner-friendly, practical, and safe.',
    `Expected JSON shape: ${schemaDescription}`,
  ].join(' ');
}

export function buildDocumentSummaryPrompt(request: DocumentSummaryRequest) {
  return {
    systemInstruction: buildStrictJsonInstruction(
      'Return only the fields needed for the document summary result. Use cautious language and avoid legal, medical, or financial certainty.',
    ),
    expectedJsonSchemaDescription:
      '{ detectedLanguage: "ja" | "en" | "unknown", simpleSummary: string, translation: string, importantFields: Array<{ label: string; value: string; explanation: string }>, suggestedAction: string, warnings: string[], disclaimer: string }',
    userPrompt: [
      `Document type: ${request.documentType}`,
      `Language mode: ${request.languageMode}`,
      'Japanese text:',
      request.text,
    ].join('\n'),
  };
}

export function buildDocumentImagePrompt(request: DocumentImageRequest) {
  return {
    systemInstruction: buildStrictJsonInstruction(
      'Read Japanese text from the image, extract important visible text, summarize the document in simple English or Taglish, identify important dates, amounts, deadlines, addresses, office names, or instructions, suggest the next safe action, avoid legal, immigration, medical, or financial certainty, include a disclaimer, and return strict JSON only.',
    ),
    expectedJsonSchemaDescription:
      '{ detectedLanguage: "ja" | "en" | "unknown", extractedText: string, simpleSummary: string, translation: string, importantFields: Array<{ label: string; value: string; explanation: string }>, suggestedAction: string, warnings: string[], disclaimer: string }',
    userPrompt: [
      `Document type: ${request.documentType}`,
      `Language mode: ${request.languageMode}`,
      'Analyze the attached image and return the structured result.',
    ].join('\n'),
  };
}

export function buildGroceryLabelPrompt(request: GroceryLabelRequest) {
  return {
    systemInstruction: buildStrictJsonInstruction(
      'Return only the fields needed for the grocery label result. Explain Japanese grocery or conbini label text in simple English or Taglish, identify possible allergens and dietary concerns, explain expiration/storage/cooking instructions if present, avoid medical guarantees, include a strong allergy disclaimer, and return strict JSON only.',
    ),
    expectedJsonSchemaDescription:
      '{ productType: string, ingredientsSummary: string, allergenWarnings: string[], dietaryWarnings: string[], expirationInfo: string, storageInfo: string, cookingInstructions: string, simpleExplanation: string, suggestedAction: string, warnings: string[], disclaimer: string }',
    userPrompt: [
      `Language mode: ${request.languageMode}`,
      `Concerns: ${request.concerns.join(', ') || 'none'}`,
      'Japanese label text:',
      request.text,
    ].join('\n'),
  };
}

export function buildGroceryLabelImagePrompt(request: GroceryLabelImageRequest) {
  return {
    systemInstruction: buildStrictJsonInstruction(
      'Read visible Japanese food label text from the image, identify the product type if possible, summarize ingredients, identify possible allergens and dietary concerns such as pork, alcohol, dairy, seafood, caffeine, spicy food, or vegetarian concerns, explain expiration, storage, and cooking instructions if visible, avoid medical certainty, include a strong allergy disclaimer, and return strict JSON only.',
    ),
    expectedJsonSchemaDescription:
      '{ productType: string, extractedText: string, ingredientsSummary: string, allergenWarnings: string[], dietaryWarnings: string[], expirationInfo: string, storageInfo: string, cookingInstructions: string, simpleExplanation: string, suggestedAction: string, warnings: string[], disclaimer: string }',
    userPrompt: [
      `Language mode: ${request.languageMode}`,
      `Concerns: ${request.concerns.join(', ') || 'none'}`,
      'Analyze the attached grocery label image and return the structured result.',
    ].join('\n'),
  };
}

export function buildConversationHelpPrompt(request: ConversationHelpRequest) {
  return {
    systemInstruction: buildStrictJsonInstruction(
      'Generate simple Japanese for daily-life situations in Japan. Provide romaji pronunciation, explain the meaning in English or Taglish, keep the wording polite and beginner-friendly, avoid overly complex Japanese, include 2-3 suggested replies, include short usage notes and safety warnings when relevant, and return strict JSON only.',
    ),
    expectedJsonSchemaDescription:
      '{ japanesePhrase: string, romaji: string, englishMeaning: string, taglishMeaning?: string, suggestedReplies: string[], usageNotes: string[], warnings: string[], disclaimer: string }',
    userPrompt: [
      `Situation: ${request.situation}`,
      `User message: ${request.userMessage}`,
      `Tone: ${request.tone}`,
      `Language mode: ${request.languageMode}`,
    ].join('\n'),
  };
}

export function buildClinicPhrasePrompt(request: ClinicPhraseRequest) {
  return {
    systemInstruction: buildStrictJsonInstruction(
      'Generate simple Japanese clinic phrases for foreigners in Japan. Provide romaji pronunciation, explain the meaning in English or Taglish, keep wording polite and beginner-friendly, include possible questions a clinic staff or doctor may ask, include suggested replies, avoid giving diagnosis or medical certainty, include a medical disclaimer, and return strict JSON only.',
    ),
    expectedJsonSchemaDescription:
      '{ japanesePhrase: string, romaji: string, englishMeaning: string, taglishMeaning?: string, doctorMayAsk: string[], suggestedReplies: string[], usageNotes: string[], warnings: string[], disclaimer: string }',
    userPrompt: [
      `Situation: ${request.situation}`,
      `Symptoms: ${request.symptoms}`,
      `Language mode: ${request.languageMode}`,
      `Urgency level: ${request.urgencyLevel}`,
    ].join('\n'),
  };
}

export function buildWorkPhrasePrompt(request: WorkPhraseRequest) {
  return {
    systemInstruction: buildStrictJsonInstruction(
      'Generate simple Japanese workplace phrases for foreigners in Japan. Support part-time job situations in conbini, restaurant, warehouse, office, and general work scenarios. Provide romaji pronunciation, explain the meaning in English or Taglish, keep wording polite, natural, and beginner-friendly, include possible things a manager, coworker, or customer may say, include suggested replies, avoid overly complex Japanese, avoid giving legal or employment certainty, and return strict JSON only.',
    ),
    expectedJsonSchemaDescription:
      '{ japanesePhrase: string, romaji: string, englishMeaning: string, taglishMeaning?: string, usageNotes: string[], alternativePhrases: string[], managerMaySay: string[], suggestedReplies: string[], warnings: string[], disclaimer: string }',
    userPrompt: [
      `Situation: ${request.situation}`,
      `Job type: ${request.jobType}`,
      `Tone: ${request.tone}`,
      `Language mode: ${request.languageMode}`,
    ].join('\n'),
  };
}
