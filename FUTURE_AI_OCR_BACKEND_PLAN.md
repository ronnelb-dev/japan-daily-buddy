# Gemini-First Future AI/OCR Backend Plan

## Summary

Japan Daily Buddy should stay local-first in the Expo React Native app and use mock OCR / mock AI until a backend is added. When the app is ready for real OCR and AI, those calls should move to a backend layer so provider keys never live inside the React Native app. The first real AI provider for MVP testing should be Gemini, but the backend must stay provider-agnostic so the app can switch later without screen changes. The backend can be either Supabase Edge Functions or a Node.js API, and the app should only talk to that backend after the user explicitly confirms they want to send text or images online.

## Why a backend is needed

- Do not store OpenAI, Google Vision, Gemini, or OCR API keys inside the React Native app.
- Keep provider credentials on the server side only.
- Use Supabase Edge Functions or a Node.js API as the trust boundary between the app and external AI/OCR providers.
- Ask for user confirmation before uploading any image or text.
- Keep local-first behavior as the default, with mock OCR / mock AI remaining the fallback in the mobile app.
- Gemini is the first real AI provider for MVP testing, with free-tier usage only until later product decisions are made.

## Future architecture

```mermaid
flowchart LR
  A[Expo React Native App] --> B[Supabase Edge Function or Node.js API]
  B --> C[OCR Provider]
  C --> D[AI Provider]
  D --> E[Structured JSON Response]
  E --> A
```

Recommended flow:

1. User selects an image or pastes text in the mobile app.
2. The app asks for confirmation before sending anything online.
3. The app uploads only the needed payload to a backend endpoint.
4. The backend calls OCR first when needed, then AI.
5. The backend returns structured JSON shaped for the current app screens.
6. The mobile app renders the result and may optionally let the user save it locally.

## Future endpoints

### `POST /ocr/document`

```ts
type DocumentOcrRequest = {
  imageUri: string
  documentType?: 'cityHall' | 'apartment' | 'bill' | 'clinic' | 'work' | 'school' | 'delivery' | 'other'
}

type DocumentOcrResponse = {
  extractedText: string
  language: 'ja' | 'en' | 'unknown'
  confidence: number
  detectedDocumentType?: string
}
```

### `POST /ocr/grocery-label`

```ts
type GroceryLabelOcrRequest = {
  imageUri: string
  scenario?: 'onigiri' | 'bento' | 'instantRamen' | 'milkDrink' | 'snack' | 'frozenFood' | 'breadPastry' | 'sauceSeasoning'
}

type GroceryLabelOcrResponse = {
  extractedText: string
  language: 'ja' | 'en' | 'unknown'
  confidence: number
  detectedProductType?: string
}
```

### `POST /ai/document-summary`

```ts
type DocumentSummaryRequest = {
  text: string
  languageMode: 'english' | 'taglish'
  documentType: 'cityHall' | 'apartment' | 'bill' | 'clinic' | 'work' | 'school' | 'delivery' | 'other'
}

type DocumentSummaryResponse = {
  detectedLanguage: 'ja' | 'en' | 'unknown'
  simpleSummary: string
  translation: string
  importantFields: Array<{ label: string; value: string; explanation: string }>
  suggestedAction: string
  warnings: string[]
  disclaimer: string
}
```

### `POST /ai/grocery-label`

```ts
type GroceryLabelAiRequest = {
  japaneseText: string
  languageMode: 'en' | 'taglish'
  concerns: Array<
    | 'allergies'
    | 'pork'
    | 'alcohol'
    | 'caffeine'
    | 'spicyFood'
    | 'dairy'
    | 'seafood'
    | 'vegetarianConcern'
    | 'expirationDate'
    | 'cookingInstructions'
  >
}

type GroceryLabelAiResponse = {
  productType: string
  ingredientsSummary: string
  nutritionInfo?: string
  allergenWarnings: string[]
  dietaryWarnings: string[]
  expirationInfo: string
  storageInfo: string
  cookingInstructions: string
  simpleExplanation: string
  suggestedAction: string
  disclaimer: string
}
```

### `POST /ai/conversation-help`

```ts
type ConversationHelpRequest = {
  situation: string
  whatToSay: string
  tone: 'polite' | 'casual' | 'verySimple'
}

type ConversationHelpResponse = {
  japanese: string
  romaji: string
  englishMeaning: string
  taglishMeaning?: string
  suggestions: string[]
  politeLevel: 'casual' | 'polite'
}
```

### `POST /ai/clinic-phrase`

```ts
type ClinicPhraseRequest = {
  situation: string
  japanese?: string
  languageMode?: 'english' | 'taglish'
}

type ClinicPhraseResponse = {
  japanese: string
  romaji: string
  englishMeaning: string
  taglishMeaning?: string
  category: string
  notes?: string
}
```

### `POST /ai/work-phrase`

```ts
type WorkPhraseRequest = {
  situation: string
  jobType?: 'general' | 'conbini' | 'restaurant' | 'warehouse' | 'office'
  tone?: 'casual' | 'polite' | 'workplace'
}

type WorkPhraseResponse = {
  japanese: string
  romaji: string
  englishMeaning: string
  taglishMeaning?: string
  politeLevel: 'casual' | 'polite' | 'workplace'
  jobType: 'general' | 'conbini' | 'restaurant' | 'warehouse' | 'office'
  notes?: string
}
```

## Provider-agnostic AI design

The backend should use a provider adapter layer so the mobile app never depends on a specific AI vendor:

- `aiProvider.ts` as the shared interface
- `geminiProvider.ts` as the first real MVP implementation
- `openaiProvider.ts` as an optional future placeholder only

This keeps the app swappable later if the team decides to move away from Gemini.

## Gemini-first MVP notes

- Use the Gemini API as the first real AI provider for MVP testing.
- Use a Gemini free API key for now.
- Recommended model: `gemini-2.5-flash`
- Optional cheaper/faster model: `gemini-2.5-flash-lite`
- The Gemini free API key is for MVP testing only. Free limits and rate limits may change. Production should monitor usage, errors, and costs.
- The backend, not the React Native app, should read `GEMINI_API_KEY` and `GEMINI_MODEL`.
- Do not store `GEMINI_API_KEY` in the React Native app, `app.json`, `eas.json`, or any `EXPO_PUBLIC_*` environment variable.
- Keep the backend provider-agnostic so the mobile app never cares whether Gemini or another provider is used later.

## Privacy rules

- Images stay local by default.
- Ask the user to confirm before any upload.
- Show an AI disclaimer in the UI for anything that leaves the device.
- Keep Delete Local Data as an on-device privacy control.
- Do not save sensitive document text unless the user explicitly chooses to save it.
- Keep local saved results as the default until a future sync flow is intentionally added.
- Keep real AI and OCR optional, and keep mock mode as the default fallback until a user intentionally enables online processing.
- Do not send any text or image online unless the user explicitly confirms the action in the app.

## Migration plan

1. Replace `mockOcr.ts` with a real OCR implementation behind the same service boundary later.
2. Replace `mockAi.ts` with a backend AI client that talks to the future API endpoints through `aiProvider.ts`.
3. Implement `geminiProvider.ts` first, with `openaiProvider.ts` left as an optional placeholder for later.
4. Keep the current screen APIs stable so Document Helper, Grocery Label Helper, Conversation Helper, Clinic Helper, and Work Phrase Practice do not need a redesign.
5. Keep local-only saved results first, then add optional Supabase sync later only if product scope allows it.
6. Preserve the same structured JSON response shapes so the current UI can keep working with minimal changes.

## Non-goals for now

- This is a future plan only. Do not implement the backend yet.
- Do not add real OCR providers, OpenAI, Gemini keys, Google Vision, Supabase sync, or API keys to the mobile app.
- Do not change the current local-first mock behavior until the backend plan is intentionally executed.
