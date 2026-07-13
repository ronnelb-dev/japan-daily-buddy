export type GroceryLanguageMode = 'english' | 'taglish';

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

export type MockGroceryLabelScenario = {
  id: string;
  productType: string;
  keywords: string[];
  ingredientsSummary: string;
  nutritionInfo: string;
  allergenWarnings: string[];
  dietaryWarnings: string[];
  expirationInfo: string;
  storageInfo: string;
  cookingInstructions: string;
  simpleExplanation: string;
  suggestedAction: string;
};

export type GroceryLabelAnalysisRequest = {
  japaneseText: string;
  languageMode: GroceryLanguageMode;
  concerns: GroceryConcern[];
};

export type GroceryLabelAnalysisResult = {
  productType: string;
  extractedText?: string;
  ingredientsSummary: string;
  allergenWarnings: string[];
  dietaryWarnings: string[];
  expirationInfo: string;
  storageInfo: string;
  cookingInstructions: string;
  simpleExplanation: string;
  suggestedAction: string;
  warnings: string[];
  disclaimer: string;
};

export type SavedGroceryScan = {
  id: string;
  inputPreview: string;
  productType: string;
  extractedText?: string;
  simpleExplanation: string;
  ingredientsSummary: string;
  nutritionInfo?: string;
  allergenWarnings: string[];
  dietaryWarnings: string[];
  expirationInfo: string;
  storageInfo: string;
  cookingInstructions: string;
  suggestedAction: string;
  warnings?: string[];
  disclaimer: string;
  languageMode: GroceryLanguageMode;
  concerns: GroceryConcern[];
  createdAt: string;
  updatedAt?: string;
};
