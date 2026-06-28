export type GroceryLanguageMode = 'english' | 'taglish';

export type GroceryConcern =
  | 'allergies'
  | 'pork'
  | 'alcohol'
  | 'caffeine'
  | 'spicyFood'
  | 'dairy'
  | 'seafood'
  | 'vegetarian'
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
  ingredientsSummary: string;
  nutritionInfo: string;
  allergenWarnings: string[];
  dietaryWarnings: string[];
  expirationInfo: string;
  storageInfo: string;
  cookingInstructions: string;
  simpleExplanation: string;
  suggestedAction: string;
  disclaimer: string;
};

export type SavedGroceryScan = {
  id: string;
  inputPreview: string;
  productType: string;
  simpleExplanation: string;
  ingredientsSummary: string;
  allergenWarnings: string[];
  dietaryWarnings: string[];
  expirationInfo: string;
  storageInfo: string;
  cookingInstructions: string;
  suggestedAction: string;
  disclaimer: string;
  languageMode: GroceryLanguageMode;
  concerns: GroceryConcern[];
  createdAt: string;
};
