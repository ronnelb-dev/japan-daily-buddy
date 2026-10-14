# Japan Daily Buddy Beta

Japan Daily Buddy is a React Native + Expo mobile assistant for foreigners, especially Filipinos, who are moving to or living in Japan.

The shipped beta is local-first and mock-first. Core tools and saved data work without signing in. Gemini text/image analysis and Supabase account/cloud backup are optional paths that appear only when the build is configured for them. Train Pass Helper and Address Formatter remain Coming soon.

## Current Capability Matrix

| Capability | Shipped behavior | Default / requirement |
| --- | --- | --- |
| Local tools and saved data | Profile, expenses, reminders, checklists, phrases, document summaries, grocery scans, and helper history are stored on the device first | Available in guest mode |
| Mock helpers | Document, grocery, conversation, clinic, and work helpers can create labeled sample results | Default; no account required |
| Camera and photo picker | Users can choose or take document/grocery photos | Device support and permission required |
| Local photo reading | Creates labeled sample Japanese text; it does not read the actual image | Default image fallback |
| Gemini text/image analysis | Sends the selected text or image to the configured online Gemini backend through an explicit Gemini action | Off by default; backend, network, and quota required |
| Gemini confirmation | Asks before each online request by default; if disabled, tapping a Gemini action sends without a separate prompt | User-controlled setting |
| Account and cloud backup | Supports configured Supabase email/password auth and independent opt-in backup for selected categories | Supabase configuration, sign-in, and category opt-in required |
| Profile and settings backup | Explicit Back up now and Restore actions for the full profile, AI preferences, and reminder preferences; notification IDs stay on the device | Opt in under Cloud Sync; restoring replaces matching local values after confirmation |
| Restore enabled backups | Confirmed, download-only restore for every enabled category; reports restored, skipped, and failed categories | Sign in and opt in to the categories you want to restore; sensitive categories also need sensitive backup enabled |
| Sensitive backup | Can back up saved document summaries, grocery scans, and AI history previews | Off by default; global backup, sensitive consent, and a category switch required |
| Full images in cloud backup | Not uploaded by document/grocery backup | Intentionally excluded |
| Full account deletion | Not available in Beta 3; local and cloud record deletion controls are separate | Intentional limitation |

The Privacy & Data screen exports local settings and saved records. Delete all local app data clears every app storage key, cancels local reminders, signs out this device, and returns to onboarding. Delete cloud backup data removes backed-up expenses, phrases, garbage settings, profile, and app preferences, then disables those backup switches so the retained local records are not uploaded again by a later sync. Sensitive cloud data has a separate deletion action.

Apply the Supabase migration `20261010000000_profile_location_sync.sql` before enabling profile and settings backup in a deployed environment.

For a new demo account, apply `20261014000000_sync_upsert_unique_indexes.sql` before syncing or seeding. After the account owner signs up in the app, run `node scripts/seed-demo-cloud.cjs --project-ref wqwikywhlkcnpwphccqz --user-id <account-uuid> --email <account-email>` to preview the target. Add `--apply` only after confirming the account and row counts. The command checks the linked project, account identity, upsert indexes, and existing rows; it refuses to overwrite personal backup data and is safe to rerun. Demo records are fictional and stay in the account until deleted. In Settings → Cloud backup, enable the relevant category switches and use **Restore all enabled backups** to download the examples without pushing an empty device first. Document and grocery examples also require sensitive backup consent; AI history previews require that consent and their switch under Settings → AI & history.

## Tech Stack

- React Native with Expo
- TypeScript
- Expo Router
- AsyncStorage for local-first data
- Mock helper services plus an optional Gemini backend client
- Optional Supabase authentication and category-based cloud backup
- Expo Image Picker and local notifications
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
  services/            Storage, mock helpers, Gemini API, auth, sync, media, OCR, and notifications
  types/               Shared TypeScript types
  utils/               Storage, date, and ID helpers
```


## UI/UX Design System

Japan Daily Buddy should feel like a **clean Japanese lifestyle app + friendly foreigner helper**. The design direction is not a government portal and not a complicated productivity app. It should feel like a calm personal assistant for surviving daily life in Japan.

### Design Vibe

```txt
Clean Japanese lifestyle app + friendly foreigner helper

A personal assistant for surviving daily life in Japan.
```

The UI should feel:

- Simple
- Mobile-first
- Calm
- Beginner-friendly
- Trustworthy
- Not too crowded
- Easy to use even if the user is stressed, confused, or in a hurry

Avoid making the app feel too formal, intimidating, or government-like. The app should guide the user step by step with short explanations, clear actions, and helpful reminders.

### Suggested Color Palette

Use soft Japan-inspired colors that feel warm, practical, and friendly.

```ts
export const Colors = {
  primary: "#D94F45",        // soft Japan red
  secondary: "#F7C873",      // warm yellow
  background: "#FAF7F2",     // warm off-white
  card: "#FFFFFF",

  textPrimary: "#1F2937",
  textSecondary: "#6B7280",

  success: "#4CAF50",
  warning: "#F59E0B",
  danger: "#EF4444",

  border: "#E5E7EB",

  softRed: "#FDECEA",
  softYellow: "#FFF4D6",
  softGreen: "#EAF7EA",
  softBlue: "#EAF3FF",
};
```

### Color Usage Guide

| Color | Usage |
| --- | --- |
| `primary` | Main buttons, selected tabs, important actions |
| `secondary` | Friendly highlights, tips, warm helper cards |
| `background` | Main app screen background |
| `card` | Cards, panels, form containers |
| `textPrimary` | Titles and important text |
| `textSecondary` | Descriptions, helper text, subtitles |
| `success` | Completed tasks, safe status, positive confirmation |
| `warning` | Reminders, caution, upcoming tasks |
| `danger` | Emergency actions, destructive actions, urgent warnings |
| `border` | Card borders, dividers, input borders |

### Typography

Use system fonts first to keep the Expo MVP simple. The app should be readable and calm, especially for users who may be stressed or unfamiliar with Japan.

```ts
export const FontSize = {
  xs: 12,
  sm: 13,
  md: 15,
  lg: 18,
  xl: 24,
  xxl: 30,
};
```

Recommended hierarchy:

```txt
Screen title: 24px, bold
Section title: 18px, semibold
Card title: 16px, semibold
Body text: 14px to 15px
Helper text: 13px
Button text: 15px, semibold
```

### Spacing and Radius

Use generous spacing so the app does not feel crowded.

```ts
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};
```

### Card Style

Cards should be the main UI pattern. They should feel soft, organized, and easy to scan.

```ts
export const cardStyle = {
  backgroundColor: "#FFFFFF",
  borderRadius: 20,
  padding: 16,
  borderWidth: 1,
  borderColor: "#E5E7EB",
  shadowColor: "#000",
  shadowOpacity: 0.04,
  shadowRadius: 8,
  elevation: 2,
};
```

Each card should usually contain:

```txt
Icon
Title
One short description
One clear action
```

Example:

```txt
Trash Reminder
Burnable trash may be collected tomorrow morning.
View trash guide
```

### Button Style

Use clear but friendly buttons.

Recommended button types:

- Primary button: main action, red background
- Secondary button: soft background, dark text
- Outline button: less important actions
- Danger button: emergency or delete actions only

Button labels should be human and specific.

Use:

```txt
Save my info
View trash guide
Copy phrase
Add expense
Check emergency steps
```

Avoid:

```txt
Submit
Execute
Proceed
Confirm data
```

### App Navigation

Use simple bottom tabs for the MVP.

```txt
Bottom Tabs
  ├─ Home
  ├─ Tools
  ├─ Saved
  └─ Settings
```

Recommended purpose:

- **Home**: What the user needs today
- **Tools**: All practical Japan helper modules
- **Saved**: Saved address, phrases, document summaries, grocery scans, emergency contacts
- **Settings**: Profile, language preference, privacy, developer notes, delete local data

### Home Dashboard Layout

The dashboard should not show all 13 modules at once. It should show the most useful daily information first.

```txt
Good morning, Ronnel
Here’s what may help you today.

[Today’s Reminder Card]
Burnable trash may be collected tomorrow morning.
Button: View trash guide

[Quick Help Row]
Document Help | Clinic Phrase | Emergency

[Japan Life Cards]
Expenses this week
Move-in checklist progress
Saved address

[Common Tools]
Garbage
Train Pass
Grocery Label
Work Phrases
```

### Recommended Reusable UI Components

Create these components first so the app stays consistent as modules grow.

```txt
src/components/ui/
  ScreenContainer.tsx
  AppCard.tsx
  AppButton.tsx
  AppTextInput.tsx
  SectionHeader.tsx
  InfoBanner.tsx
  EmptyState.tsx
  TagPill.tsx

src/components/modules/
  ModuleCard.tsx
  ReminderCard.tsx
  ProgressCard.tsx
  ChecklistItem.tsx
  PhraseCard.tsx
  ExpenseItem.tsx
```

### Module UI Direction

#### Garbage Helper

The Garbage Helper should feel visual and easy to understand.

Use category cards:

```txt
Burnable
Plastic
PET Bottles
Cans
Bottles
Paper
Oversized
```

Each card should show:

```txt
Collection day
Example items
Small warning note
```

#### Document Helper

The Document Helper should feel safe and private.

Recommended copy:

```txt
Paste Japanese text or upload a photo.
We’ll help summarize it in simple English or Taglish.
```

Add a privacy note:

```txt
Mock mode creates a sample result on this device. Gemini is optional and sends the text or image online only when you choose a Gemini action. Confirmation is on by default.
```

#### Clinic Helper

The Clinic Helper should be situation-based instead of form-heavy.

Example situation cards:

```txt
I have a fever
I have stomach pain
I need medicine
I have allergies
I need to explain symptoms
```

Each result should show:

```txt
Japanese phrase
Romaji
English meaning
Copy button
```

#### Expense Tracker

The Expense Tracker should be simple and practical.

Use simple categories:

```txt
Food
Transport
Rent
Utilities
Shopping
Health
Other
```

Dashboard summary example:

```txt
This week: ¥12,400
Biggest category: Food
```

Avoid complex charts in the MVP. Use simple totals, category summaries, and progress bars first.

#### Emergency Guide

The Emergency Guide should be very clear and easy to access.

Top emergency cards:

```txt
Call 119
Call 110
Nearest evacuation place
Emergency bag checklist
Embassy / important contacts
```

Use red only for urgent actions. Keep the rest of the screen calm and readable.

### Writing and Copy Style

The app should sound like a helpful friend, not a government form.

Use:

```txt
No worries — we’ll guide you step by step.
Save this so you can find it quickly later.
Not sure what this means? Paste the Japanese text here.
This is only a guide. For urgent situations, contact local authorities.
```

Avoid:

```txt
Input municipal information.
Submit required data.
Invalid operation.
User must comply with procedure.
```

### Accessibility Guidelines

- Use readable text sizes.
- Keep strong contrast between text and background.
- Do not rely on color alone for status.
- Add labels to buttons and icons.
- Make emergency actions large and easy to tap.
- Keep forms short and split long workflows into steps.

### Design Summary

The app should look like:

```txt
Warm off-white background
White rounded cards
Soft Japan red buttons
Warm yellow helper highlights
Simple rounded icons
Short explanations
Big readable text
Calm empty states
Step-by-step screens
```

The goal is to make Japan Daily Buddy feel like a **friendly daily-life companion for foreigners in Japan**, especially Filipinos who need practical help with daily tasks.

## Current System Design and Roadmap Notes

The app uses a **local-first mobile architecture**. It works without an account, saves app data on the device first, and uses configured online services only after the user enables and invokes them.

The phase sections below preserve the original product roadmap. Phases 1–4 now contain shipped capabilities; they are historical implementation guidance, not statements that AI, image selection, authentication, or cloud backup are still unimplemented. The capability matrix above is the source of truth for the current beta.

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
│  Dashboard, Garbage, Expenses, Clinic, Media │
│  Conversation, Emergency, Move-in, Settings  │
├─────────────────────────────────────────────┤
│             Shared App Layer                 │
│  UI components, hooks, constants, types      │
├─────────────────────────────────────────────┤
│              Service Layer                   │
│  Storage, mock helpers, Gemini API, media     │
│  notifications, Supabase auth and sync       │
├─────────────────────────────────────────────┤
│                Data Layer                    │
│  AsyncStorage first, mock/sample data         │
│  optional Supabase backup                    │
└─────────────────────────────────────────────┘
```

### Current Beta Architecture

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
 ├─ mockAi.ts for local sample responses
 │
 ├─ aiClient.ts for configured Gemini requests
 │
 ├─ image picker and sample OCR services
 │
 └─ Supabase auth and category sync services
 │
 ▼
Local Device Storage
 AsyncStorage
```

### Core Design Principle

Keep the app useful with local data and sample helpers even when optional online services are unavailable.

Recommended approach:

### Roadmap Phase 1: Offline Local-First MVP (shipped foundation)

**Goal:** Make the app useful without internet, login, real AI, OCR, or Supabase. The user should be able to open the app and get practical help immediately.

**Main focus:** Build a polished local app foundation that feels calm, fast, and beginner-friendly.

**What to build:**

1. **Dashboard foundation**
   - Show a friendly greeting and short daily summary.
   - Show the next useful action, such as trash reminder, move-in task, emergency shortcut, or expense summary.
   - Show a small quick-help row for urgent modules: Document Help, Clinic Phrase, and Emergency.
   - Show a clean module grid for the rest of the tools.

2. **Reusable UI system**
   - Create shared components before improving every screen.
   - Recommended components:
     - `ScreenContainer`
     - `AppCard`
     - `AppButton`
     - `AppTextInput`
     - `SectionHeader`
     - `InfoBanner`
     - `ModuleCard`
     - `ReminderCard`
     - `ChecklistItem`
     - `PhraseCard`
     - `EmptyState`
   - Keep styles consistent with the soft Japan-inspired design system.

3. **Local profile and settings**
   - Save display name, language preference, prefecture, city, ward, and reminder preferences locally.
   - Add a Settings screen with:
     - Language mode: English or Taglish
     - City/ward setting
     - Privacy note
     - Delete local data button
     - Developer notes for future integrations

4. **Core local modules**
   - Make these modules usable first because they do not require real AI:
     - Emergency checklist
     - Apartment move-in checklist
     - Saved address formatter
     - Expense tracker
     - Garbage helper with mock city rules
   - Each module should have loading, empty, and saved states.

5. **Mock helper baseline**
   - Keep document, conversation, clinic, grocery, and work sample helpers available without online services.
   - Label sample results clearly.
   - Preserve the same result UI when an optional Gemini result is selected.

**Historical Phase 1 data storage:**

- Use `AsyncStorage` as the local source of truth.
- Use centralized storage keys from `src/constants/storageKeys.ts`.
- Use hooks like `useStoredState`, `useChecklist`, and `useExpenses` to avoid repeating storage logic inside screens.

**Success criteria:**

- App can run without internet.
- No login is required.
- All main screens are reachable through Expo Router.
- Dashboard shows useful local data.
- Expenses, checklists, saved address, and settings persist after closing the app.
- `npm run typecheck` passes.

**Historical Phase 1 boundaries:**

- Supabase, online AI, paid OCR, and push services were deferred during the initial foundation work. Optional Supabase/Gemini paths and local notifications have since shipped as described above.
- Do not overbuild admin panels or backend services.

### Roadmap Phase 2: Device Features MVP (shipped foundation)

**Goal:** Add useful phone features while still keeping the app mostly local-first.

**Main focus:** Let users interact with real-world Japan tasks using their phone camera, photo picker, and local reminders.

**What to build:**

1. **Photo picker for document and grocery modules**
   - Use Expo Image Picker first before adding complex camera flows.
   - Allow users to select a photo of a Japanese document or grocery label.
   - Show image preview before processing.
   - For now, pass mock extracted text into the existing mock AI functions.

2. **Camera-ready service structure**
   - Add service files that can later be replaced by real OCR:
     - `src/services/ocr/mockOcr.ts`
     - `src/services/ocr/ocrService.ts`
   - Keep the screen logic separate from OCR logic.

3. **Local notifications**
   - Add Expo local notifications for reminders.
   - Start with:
     - Trash reminder evening before collection day
     - Trash reminder morning of collection day
     - Move-in checklist due date reminder
     - Emergency bag monthly check reminder
   - Ask permission clearly and explain why reminders are useful.

4. **Better saved results**
   - Save useful generated content locally:
     - Document summaries
     - Clinic phrases
     - Conversation phrases
     - Grocery scan results
     - Work phrases
   - Add a simple Saved screen to view them.

**Success criteria:**

- User can select an image from their phone.
- App can show mock OCR and mock AI results from that image flow.
- User can enable and disable local reminders.
- Saved results are available offline.
- Permission prompts are friendly and not forced.

**Avoid in this phase:**

- Do not send private images to external APIs yet.
- Do not store real API keys in the app.
- Do not require account creation.
- Do not make notifications too frequent or annoying.

### Roadmap Phase 3: Secure Smart MVP (Gemini path shipped; sample OCR retained)

**Historical goal:** Add optional online intelligence through a secure backend while preserving local sample fallbacks. Gemini text/image analysis is shipped; local photo reading remains intentionally sample/mock OCR.

**Main focus:** Add intelligence without exposing API keys or sending private user data without consent.

**What shipped from this phase:**

1. **Backend or Supabase Edge Functions**
   - A secure backend layer handles Gemini requests.
   - Current functions cover document text/image, grocery text/image, conversation, clinic, and work helpers.
   - The mobile app calls the backend and never stores the Gemini secret.

2. **Real document helper**
   - Extract Japanese text from an image or pasted text.
   - Return:
     - Simple summary
     - English or Taglish explanation
     - Important fields
     - Suggested next action
     - Safety disclaimer

3. **Real conversation and clinic phrase helper**
   - Generate Japanese phrases with:
     - Japanese text
     - Romaji pronunciation
     - English/Taglish meaning
     - Polite version
     - Simple version
     - Copy button

4. **Real grocery label helper**
   - Extract ingredients and warnings.
   - Support user allergy notes later.
   - Use safe wording and avoid medical certainty.

5. **Consent and privacy flow**
   - Before sending text or images to AI, show a clear confirmation.
   - Example: “This will send the selected text/image to an AI service for analysis.”
   - Allow users to cancel.

**Success criteria:**

- Real AI calls are handled only through backend or Edge Functions.
- No API keys are stored in the mobile app.
- User sees a privacy confirmation before AI processing.
- AI responses use structured JSON so the UI stays stable.
- Errors show friendly fallback messages.

**Avoid in this phase:**

- Do not make AI results sound official or guaranteed.
- Do not replace emergency, medical, legal, or immigration advice with AI-only answers.
- Do not save sensitive AI history to the cloud without user consent.

### Roadmap Phase 4: Cloud Sync and Account MVP (shipped when configured)

**Historical goal:** Let users opt into account-backed data categories while keeping the app usable without login.

**Main focus:** Add accounts only after the local app is already useful.

**What to build:**

1. **Supabase Auth**
   - Add optional login.
   - Continue allowing guest/local mode.
   - Use Supabase Auth only when the user wants backup or sync.

2. **Cloud database tables**
   - Sync these first:
     - User profile
     - Saved addresses
     - Expenses
     - Checklist items
     - Trash settings
     - AI history if user allows it

3. **Sync strategy**
   - Keep AsyncStorage as the local cache.
   - On login, upload local data to Supabase after confirmation.
   - On app start, pull latest cloud data if logged in.
   - Track `updatedAt` fields to prevent overwriting newer data.

4. **Data controls**
   - Add:
     - Export local data
     - Delete local data
     - Delete cloud account data
     - Turn cloud sync on/off

**Success criteria:**

- App still works without login.
- Logged-in users can back up and restore data.
- User can control what gets synced.
- Local data and cloud data do not conflict silently.

**Avoid in this phase:**

- Do not force sign-up during onboarding.
- Do not sync sensitive document or clinic content by default.
- Do not make the app dependent on internet connection.

### Roadmap Phase 5: Japan-Specific Data and Personalization (ongoing)

**Goal:** Make the app more useful for real daily life in Japan by adding better local data and Filipino-friendly guidance.

**Main focus:** Improve usefulness based on location, language, and common foreigner situations.

**What to build:**

1. **City/ward-specific trash data**
   - Start with a small manually curated dataset.
   - Add prefecture, city, ward, trash category, collection days, notes, and example items.
   - Show a disclaimer that users should confirm with their city/ward website.

2. **Filipino-friendly onboarding**
   - Ask only a few questions:
     - Are you already in Japan or moving soon?
     - Which prefecture/city/ward?
     - Preferred language: English or Taglish?
     - Main concern: trash, documents, clinic, work, expenses, emergency, apartment?

3. **Phrase packs**
   - Add common phrase packs:
     - City hall
     - Clinic
     - Train station
     - Convenience store
     - Apartment move-in
     - Part-time work
     - Emergency

4. **Curated daily-life guides**
   - Add simple step-by-step guides:
     - First week in Japan
     - Moving into an apartment
     - Visiting city hall
     - Opening a bank account
     - Getting a SIM card
     - Going to a clinic

5. **Personalized dashboard**
   - Show cards based on the user’s situation.
   - Example:
     - Moving soon: show move-in tasks first.
     - Living in Japan: show trash, expenses, phrases, and emergency shortcuts first.
     - Working part-time: show work phrase practice and schedule reminders.

**Success criteria:**

- The app feels more specific to real life in Japan.
- Filipino users can understand the app quickly through English/Taglish guidance.
- Users see fewer irrelevant modules on the dashboard.
- City/ward data is clearly marked as guide-only unless officially verified.

**Avoid in this phase:**

- Do not claim trash rules are official unless sourced and verified.
- Do not overload onboarding with too many questions.
- Do not hide important emergency information behind personalization.

### Recommended Build Order

Use this order to keep the MVP practical and manageable:

```txt
1. Shared design system and reusable UI components
2. Expo Router navigation and bottom tabs
3. Dashboard
4. Settings and local profile
5. Emergency checklist
6. Move-in checklist
7. Saved address formatter
8. Expense tracker
9. Garbage helper with mock city rules
10. Clinic phrase helper with mock responses
11. Conversation helper with mock responses
12. Work phrase practice
13. Document helper with mock text input
14. Grocery label helper with mock text input
15. Saved screen for local saved results
16. Image picker and mock OCR flow
17. Local notifications
18. Secure AI backend or Supabase Edge Functions
19. Optional Supabase Auth and cloud sync
20. City/ward-specific data and personalization
```

### Codex Implementation Rule

When using Codex, ask it to implement only **one phase or one module at a time**.

Good Codex task format:

```txt
Improve the Japan Daily Buddy Dashboard only.

Requirements:
- Keep React Native + Expo + TypeScript.
- Keep Expo Router.
- Keep AsyncStorage local-first.
- Use the existing design system colors.
- Use reusable components from src/components.
- Preserve current Supabase/Gemini behavior unless the task explicitly changes it.
- Keep mock mode and guest mode available.
- Do not install unnecessary dependencies.
- Run npm run typecheck and fix errors.
- Summarize changed files.
```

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

### Example: Current Photo and Gemini Paths

```txt
User selects or takes a document/grocery photo
  ↓
Mock action creates labeled sample text locally
  ↓
Optional alternative: user chooses Gemini image analysis
  ↓
App asks for confirmation when that setting is enabled
  ↓
Configured backend sends the selected image to Gemini
  ↓
Result is labeled by source and saved locally first
```

## Current Optional Backend Design with Supabase

Supabase remains optional. When configured, it provides authentication, selected-category backup, and the protected Gemini function path. Without it, guest/local use remains available.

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
  ├─ ai-document-summary / ai-document-image
  ├─ ai-grocery-label / ai-grocery-image
  ├─ ai-conversation-help / ai-clinic-phrase
  └─ ai-work-phrase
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

Current beta rules:

- Do not require login.
- Store app data on-device first using AsyncStorage.
- Send text or images to Gemini only through an explicit Gemini action; ask first when confirmation is enabled.
- Keep clear privacy text beside Gemini settings and actions.
- Never store API keys inside the mobile app.
- Use Supabase Edge Functions or another protected backend for Gemini and any future external providers.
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

Needs internet when used:

- Gemini text/image analysis
- Account authentication and enabled cloud backup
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

## Current AI Integration Design

Do not call AI providers directly from the React Native app in production. Use a backend layer.

```txt
React Native App
  ↓
Supabase Edge Function / Node.js API
  ↓
AI Provider
  └─ Gemini for configured text and image analysis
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

## Roadmap API Contract Notes

The live beta uses the Supabase Edge Function contracts under `supabase/functions/`. The generic contract below is retained as design history and should not be treated as the current wire format.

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
  + local sample/mock helper service
  + optional Supabase auth and category backup
  + backend-only Gemini text/image calls
  + privacy-first user data handling
```

This keeps the MVP simple enough to build quickly, but structured enough to grow into a real product.


## Included Beta Modules

1. Japan Life Dashboard
2. Garbage Sorting and Collection Reminder
3. Train Pass Helper (Coming soon)
4. Japanese Document Helper (mock/sample default, optional Gemini)
5. Japanese Conversation Helper (mock default, optional Gemini)
6. Japan Expense Tracker
7. Emergency and Disaster Preparedness
8. Apartment Move-in Checklist
9. Japanese Address Formatter (Coming soon)
10. Clinic Visit Helper
11. Conbini and Grocery Label Scanner (sample default, optional Gemini)
12. Part-Time Job / Work Phrase Practice (mock default, optional Gemini)
13. Settings, account, backup, privacy, export, and deletion controls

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

## Local-First Storage

The beta uses AsyncStorage through:

```txt
src/services/storage/storage.ts
src/hooks/useStoredState.ts
```

Examples of stored data:

- Garbage city and trash categories
- Expenses and exchange rate
- Emergency checklist
- Move-in checklist
- Saved address profile

## Helper and Online AI Services

Mock AI functions are located in:

```txt
src/services/mockAi.ts
```

Current mock functions:

- `mockTranslateDocument()`
- `mockConversationHelp()`
- `mockGenerateClinicPhrase()`
- `mockAnalyzeGroceryLabel()`

These remain the offline/default sample implementations. `src/services/api/aiClient.ts` provides the optional Gemini text/image path through configured backend functions. `src/services/ocr/ocrService.ts` currently returns sample text locally and must not be described as real OCR.

## Suggested Next Steps

1. Replace sample photo reading with verified OCR while preserving the current source labels and consent boundary.
2. Add verified city/ward-specific garbage data.
3. Implement Train Pass Helper and Address Formatter.
4. Add full account deletion with an explicit confirmation and recovery policy.
5. Expand Japanese localization and Taglish onboarding.

## Notes

This is a private beta, not a production release. Local/mock paths remain the dependable baseline; optional online paths must be tested against the exact build configuration before tester distribution.
