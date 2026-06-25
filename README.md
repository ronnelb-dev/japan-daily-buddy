# Japan Daily Buddy MVP

Japan Daily Buddy is a React Native + Expo MVP for foreigners, especially Filipinos, who are moving to or living in Japan.

The app is designed as a practical daily-life assistant for Japan. It includes mock-first modules for trash schedules, train commuter pass checking, Japanese document help, conversation help, expense tracking, emergency preparation, apartment move-in tasks, address formatting, clinic phrases, grocery label scanning, and work phrase practice.

## Tech Stack

- React Native with Expo
- TypeScript
- Expo Router
- AsyncStorage for local-first data
- Mock AI services for MVP screens
- Clean reusable components

## Project Structure

```txt
src/
  app/                 Expo Router routes
  components/          Reusable UI components
  constants/           Colors and route constants
  data/                Mock data and module definitions
  hooks/               Reusable hooks
  modules/             Feature modules/screens
  services/            Mock AI services and future API services
  types/               Shared TypeScript types
  utils/               Storage, date, and ID helpers
```

## Suggested System Design

The MVP should use a **local-first mobile architecture**. This means the app works even without an internet connection, saves important user data on the device first, and only uses cloud services later when the user enables sync, OCR, AI translation, or account features.

### High-Level Architecture

```txt
┌─────────────────────────────────────────────┐
│              React Native App               │
│                Expo + TypeScript            │
├─────────────────────────────────────────────┤
│                 App Routes                  │
│  Expo Router screens, tabs, stack routes     │
├─────────────────────────────────────────────┤
│               Feature Modules               │
│  Dashboard, Garbage, Expenses, Clinic, OCR   │
│  Conversation, Emergency, Move-in, Settings  │
├─────────────────────────────────────────────┤
│             Shared App Layer                 │
│  UI components, hooks, constants, types      │
├─────────────────────────────────────────────┤
│              Service Layer                   │
│  Storage service, mock AI service, future    │
│  OCR service, notification service, API      │
├─────────────────────────────────────────────┤
│                Data Layer                    │
│  AsyncStorage first, mock data, future       │
│  Supabase sync, city trash database          │
└─────────────────────────────────────────────┘
```

### Recommended MVP Architecture

```txt
User
 │
 ▼
Expo Router Screens
 │
 ▼
Feature Module Screens
 │
 ├─ uses reusable components from src/components
 │
 ├─ reads constants from src/constants
 │
 ├─ reads mock data from src/data
 │
 ├─ uses hooks from src/hooks
 │
 ▼
Services
 │
 ├─ storage.ts for AsyncStorage
 │
 ├─ mockAi.ts for fake AI responses
 │
 ├─ future notification service
 │
 ├─ future OCR/camera service
 │
 └─ future Supabase API service
 │
 ▼
Local Device Storage
 AsyncStorage
```

### Core Design Principle

For the first MVP, avoid building a heavy backend too early. Keep the app useful even with mock data and local storage.

Recommended approach:

1. **Phase 1: Offline MVP**
   - Use AsyncStorage.
   - Use mock data.
   - Use mock AI responses.
   - No login required.
   - Focus on useful daily-life workflows.

2. **Phase 2: Smart MVP**
   - Add camera/photo picker.
   - Add OCR for documents and grocery labels.
   - Add push/local notifications for reminders.
   - Add real AI through a secure backend or Supabase Edge Functions.

3. **Phase 3: Cloud Sync**
   - Add Supabase Auth.
   - Sync user profiles, saved addresses, expenses, checklists, and reminders.
   - Add server-side city/ward trash rules.
   - Add user settings backup.

4. **Phase 4: Community and Personalization**
   - Add city-specific tips.
   - Add Filipino-friendly onboarding.
   - Add Taglish/Japanese phrase packs.
   - Add curated guides for moving, clinics, work, and emergencies.

## Proposed Folder Structure Upgrade

The current structure is already clean. To make it easier to scale, consider this slightly expanded structure:

```txt
src/
  app/
    (tabs)/
      index.tsx
      dashboard.tsx
      modules.tsx
      settings.tsx
    garbage/
      index.tsx
      city.tsx
    expenses/
      index.tsx
      add.tsx
    clinic/
      index.tsx
    document/
      index.tsx
    grocery/
      index.tsx

  components/
    ui/
      AppCard.tsx
      AppButton.tsx
      AppTextInput.tsx
      EmptyState.tsx
      ScreenContainer.tsx
    modules/
      DashboardCard.tsx
      ChecklistItem.tsx
      ExpenseItem.tsx
      PhraseCard.tsx

  constants/
    colors.ts
    routes.ts
    storageKeys.ts
    appConfig.ts

  data/
    modules.ts
    mockGarbageRules.ts
    mockClinicPhrases.ts
    mockWorkPhrases.ts
    mockEmergencyItems.ts
    mockMoveInTasks.ts

  hooks/
    useStoredState.ts
    useChecklist.ts
    useExpenses.ts
    useDebounce.ts

  modules/
    dashboard/
      DashboardScreen.tsx
      dashboard.types.ts
    garbage/
      GarbageScreen.tsx
      garbage.types.ts
      garbage.utils.ts
    expenses/
      ExpensesScreen.tsx
      expenses.types.ts
      expenses.utils.ts
    clinic/
      ClinicScreen.tsx
      clinic.types.ts
    document/
      DocumentHelperScreen.tsx
      document.types.ts
    grocery/
      GroceryScannerScreen.tsx
      grocery.types.ts
    conversation/
      ConversationScreen.tsx
    emergency/
      EmergencyScreen.tsx
    moveIn/
      MoveInChecklistScreen.tsx
    address/
      AddressFormatterScreen.tsx
    work/
      WorkPhrasePracticeScreen.tsx
    settings/
      SettingsScreen.tsx

  services/
    ai/
      mockAi.ts
      ai.types.ts
      aiClient.ts
    storage/
      storage.ts
      storage.types.ts
    notifications/
      notificationService.ts
    ocr/
      mockOcr.ts
      ocrService.ts
    api/
      supabaseClient.ts
      userApi.ts
      syncApi.ts

  types/
    common.ts
    user.ts
    module.ts

  utils/
    date.ts
    id.ts
    currency.ts
    validation.ts
```

## Data Model Suggestions

### User Profile

```ts
export type UserProfile = {
  id: string;
  displayName?: string;
  nationality?: "Filipino" | "Other";
  currentCountry: "Japan" | "Philippines" | "Other";
  prefecture?: string;
  city?: string;
  ward?: string;
  languagePreference: "en" | "taglish" | "jp";
  createdAt: string;
  updatedAt: string;
};
```

### Saved Address

```ts
export type SavedAddress = {
  id: string;
  postalCode: string;
  prefecture: string;
  city: string;
  ward?: string;
  street: string;
  building?: string;
  roomNumber?: string;
  formattedJapanese: string;
  formattedEnglish?: string;
  createdAt: string;
  updatedAt: string;
};
```

### Garbage Rule

```ts
export type GarbageRule = {
  id: string;
  city: string;
  ward?: string;
  category: "burnable" | "nonBurnable" | "plastic" | "petBottle" | "can" | "bottle" | "paper" | "oversized";
  collectionDays: string[];
  notes?: string;
  exampleItems: string[];
};
```

### Expense

```ts
export type Expense = {
  id: string;
  title: string;
  amountYen: number;
  category: "food" | "transport" | "rent" | "utilities" | "shopping" | "health" | "other";
  date: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
};
```

### Checklist Item

```ts
export type ChecklistItem = {
  id: string;
  title: string;
  description?: string;
  category: "emergency" | "moveIn" | "documents" | "dailyLife";
  isDone: boolean;
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
};
```

### AI Request

```ts
export type AiRequest = {
  id: string;
  module: "document" | "conversation" | "clinic" | "grocery" | "work";
  inputText?: string;
  imageUri?: string;
  languageMode: "english" | "taglish";
  createdAt: string;
};
```

### AI Response

```ts
export type AiResponse = {
  id: string;
  requestId: string;
  summary?: string;
  translation?: string;
  pronunciation?: string;
  suggestedReplies?: string[];
  warnings?: string[];
  createdAt: string;
};
```

## Local Storage Key Design

Use centralized storage keys so the app does not become messy as more modules are added.

```ts
export const STORAGE_KEYS = {
  USER_PROFILE: "jdb:userProfile",
  SAVED_ADDRESS: "jdb:savedAddress",
  GARBAGE_SETTINGS: "jdb:garbageSettings",
  EXPENSES: "jdb:expenses",
  EMERGENCY_CHECKLIST: "jdb:emergencyChecklist",
  MOVE_IN_CHECKLIST: "jdb:moveInChecklist",
  SETTINGS: "jdb:settings",
  AI_HISTORY: "jdb:aiHistory",
} as const;
```

## Main App Data Flow

### Example: Expense Tracker

```txt
User adds expense
  ↓
ExpensesScreen validates form
  ↓
useExpenses hook updates state
  ↓
storage.ts saves expense list to AsyncStorage
  ↓
Dashboard reads latest expense summary
```

### Example: Document Helper Mock

```txt
User enters Japanese text or selects image
  ↓
DocumentHelperScreen sends input to mockAi service
  ↓
mockTranslateDocument returns fake summary/translation
  ↓
Screen displays result
  ↓
Optional: save result to local AI history
```

### Example: Future OCR + AI Flow

```txt
User scans document or grocery label
  ↓
Camera / image picker gets image URI
  ↓
OCR service extracts Japanese text
  ↓
AI service summarizes or translates text
  ↓
Result is displayed in simple English or Taglish
  ↓
Result can be saved locally or synced later
```

## Future Backend Design with Supabase

Supabase should be optional in the MVP. Add it only when you need login, backup, sync, or real API protection.

```txt
Mobile App
  ↓
Supabase Auth
  ↓
Supabase Database
  ├─ profiles
  ├─ saved_addresses
  ├─ expenses
  ├─ checklists
  ├─ trash_settings
  └─ ai_history
  ↓
Supabase Edge Functions
  ├─ call-openai
  ├─ ocr-document
  ├─ translate-phrase
  └─ analyze-grocery-label
```

### Suggested Supabase Tables

```txt
profiles
  id
  email
  display_name
  nationality
  prefecture
  city
  language_preference
  created_at
  updated_at

saved_addresses
  id
  user_id
  postal_code
  prefecture
  city
  ward
  street
  building
  room_number
  formatted_japanese
  created_at
  updated_at

expenses
  id
  user_id
  title
  amount_yen
  category
  date
  note
  created_at
  updated_at

checklist_items
  id
  user_id
  title
  description
  category
  is_done
  due_date
  created_at
  updated_at

trash_settings
  id
  user_id
  prefecture
  city
  ward
  selected_categories
  reminder_enabled
  created_at
  updated_at

ai_history
  id
  user_id
  module
  input_text
  image_url
  result_json
  created_at
```

## Security and Privacy Design

Because the app may handle addresses, documents, expenses, clinic phrases, and personal life information, keep privacy simple but intentional.

Recommended MVP rules:

- Do not require login for the first MVP.
- Keep user data on-device using AsyncStorage.
- Do not send document images or personal text to real AI services until the user clearly confirms.
- Add a privacy notice before enabling real AI features.
- Never store API keys inside the mobile app.
- Use Supabase Edge Functions or your own backend to call OpenAI, Google Vision, or other paid APIs.
- Add a “Delete local data” button in Settings.
- Add module-level disclaimers for medical, legal, immigration, and emergency content.

## Offline-First Strategy

The app should still be useful with no internet.

Works offline:

- Dashboard
- Saved address
- Expense tracker
- Emergency checklist
- Move-in checklist
- Mock phrase packs
- Previously saved AI results
- Cached trash settings

Needs internet later:

- Real AI translation
- OCR cloud services
- Cloud sync
- Updated trash rules
- Train fare data
- Exchange rate updates

## Notification Design

Recommended reminder types:

```txt
Trash reminders
  - Evening before collection day
  - Morning of collection day

Move-in reminders
  - City hall registration
  - Residence card address update
  - Bank account setup
  - SIM card/internet setup

Emergency reminders
  - Check emergency bag every month
  - Save nearest evacuation center
  - Save embassy/contact numbers

Expense reminders
  - Weekly spending review
  - Rent/utilities payment reminder
```

For the MVP, start with Expo local notifications. Later, use push notifications only if you add accounts and cloud sync.

## Suggested Navigation Design

```txt
Bottom Tabs
  ├─ Home
  ├─ Tools
  ├─ Saved
  └─ Settings

Home
  ├─ Today in Japan
  ├─ Trash reminder card
  ├─ Expense summary card
  ├─ Emergency quick access
  └─ Move-in task progress

Tools
  ├─ Garbage Helper
  ├─ Train Pass Helper
  ├─ Document Helper
  ├─ Conversation Helper
  ├─ Expense Tracker
  ├─ Emergency Guide
  ├─ Move-in Checklist
  ├─ Address Formatter
  ├─ Clinic Helper
  ├─ Grocery Label Scanner
  └─ Work Phrase Practice

Saved
  ├─ Saved address
  ├─ Saved phrases
  ├─ Saved document summaries
  ├─ Saved grocery scans
  └─ Saved emergency contacts
```

## Recommended MVP Priorities

Build the modules in this order:

1. Dashboard
2. Settings and local profile
3. Emergency checklist
4. Move-in checklist
5. Saved address formatter
6. Expense tracker
7. Garbage helper with mock city rules
8. Clinic phrase helper
9. Conversation helper
10. Work phrase practice
11. Document translator mock
12. Grocery label scanner mock
13. Notifications
14. Real OCR and AI integration

This order gives users practical value early while keeping the technical complexity manageable.

## Production Readiness Checklist

Before releasing publicly:

- Add error handling for all storage reads/writes.
- Add loading, empty, and error states for every module.
- Add input validation.
- Add accessibility labels.
- Add privacy policy and terms.
- Add disclaimer for AI-generated output.
- Add delete/export user data options.
- Add unit tests for utils and hooks.
- Add manual QA checklist for Android and iOS.
- Test offline mode.
- Test low-storage and slow-device behavior.
- Keep API keys out of the app bundle.
- Use backend/Edge Functions for sensitive API calls.

## Suggested AI Integration Design

Do not call AI providers directly from the React Native app in production. Use a backend layer.

```txt
React Native App
  ↓
Supabase Edge Function / Node.js API
  ↓
AI Provider
  ├─ OpenAI for translation, summaries, and replies
  ├─ Google Vision or ML Kit for OCR
  └─ Optional speech-to-text provider
  ↓
Return safe structured JSON response
  ↓
Mobile app renders the result
```

Example response shape:

```ts
export type DocumentAiResult = {
  detectedLanguage: "ja" | "en" | "unknown";
  simpleSummary: string;
  taglishExplanation?: string;
  importantFields?: {
    label: string;
    value: string;
    explanation: string;
  }[];
  suggestedAction?: string;
  disclaimer: string;
};
```

## Suggested API Contract for Future Backend

```txt
POST /ai/document-summary
Body:
  text?: string
  imageUrl?: string
  languageMode: "english" | "taglish"

Response:
  summary
  translation
  importantFields
  suggestedAction
  disclaimer

POST /ai/conversation-help
Body:
  situation
  userMessage
  tone

Response:
  japanesePhrase
  romaji
  englishMeaning
  suggestedReplies[]

POST /ai/grocery-label
Body:
  text?: string
  imageUrl?: string
  allergies?: string[]

Response:
  productType
  ingredientsSummary
  warnings[]
  simpleExplanation
```

## Best System Design for This MVP

The best design for Japan Daily Buddy is:

```txt
Local-first Expo app
  + modular feature folders
  + reusable shared UI
  + AsyncStorage repository layer
  + mock AI service for MVP
  + optional Supabase-ready service layer
  + backend-only AI calls later
  + privacy-first user data handling
```

This keeps the MVP simple enough to build quickly, but structured enough to grow into a real product.


## Included MVP Modules

1. Japan Life Dashboard
2. Garbage Sorting and Collection Reminder
3. Train Fare and Commuter Pass Helper
4. Japanese Document Translator / Summarizer mock
5. Japanese Conversation Helper mock
6. Japan Expense Tracker
7. Emergency and Disaster Preparedness
8. Apartment Move-in Checklist
9. Japanese Address Formatter
10. Clinic Visit Helper
11. Conbini and Grocery Label Scanner mock
12. Part-Time Job / Work Phrase Practice
13. Settings / developer notes

## Installation

```bash
npm install
npm run start
```

Then open the app using Expo Go, Android emulator, iOS simulator, or web.

```bash
npm run android
npm run ios
npm run web
```

## Type Checking

```bash
npm run typecheck
```

## Local Storage

The MVP uses AsyncStorage through:

```txt
src/utils/storage.ts
src/hooks/useStoredState.ts
```

Examples of stored data:

- Garbage city and trash categories
- Train pass calculator inputs
- Expenses and exchange rate
- Emergency checklist
- Move-in checklist
- Saved address profile

## Mock AI Services

Mock AI functions are located in:

```txt
src/services/mockAi.ts
```

Current mock functions:

- `mockTranslateDocument()`
- `mockConversationHelp()`
- `mockGenerateClinicPhrase()`
- `mockAnalyzeGroceryLabel()`

Replace these later with real services such as:

- OpenAI API
- Google Vision API
- Google ML Kit
- Expo Speech / audio recording
- Supabase Edge Functions

## Suggested Next Steps

1. Add real camera/photo picker for document and grocery scanning.
2. Add OCR using Google ML Kit or Vision API.
3. Add OpenAI API for document summaries and phrase generation.
4. Add notification reminders for trash day and move-in tasks.
5. Add Supabase auth and cloud sync.
6. Add city/ward-specific trash data.
7. Add Japanese localization and Taglish onboarding.

## Notes

This is intentionally simple and MVP-first. It is not a production app yet. The goal is to give you a clean foundation that you can open in VS Code or Codex and extend module by module.
