# Japan Daily Buddy MVP Implementation Checklist

This checklist translates `README.md` into an implementation sequence for the local-first MVP.

Global constraints for this phase:

- Keep React Native, Expo, TypeScript, and Expo Router.
- Keep the app usable without login or internet access.
- Store user-created data locally with AsyncStorage.
- Use mock data and mock AI responses.
- Implement one foundation area or feature module at a time.
- Preserve clear boundaries between routes, feature screens, hooks, services, and data.
- Do not add Supabase, real OpenAI calls, OCR, cloud sync, or push notifications.

## 1. Foundation Setup

### Goal

Prepare a clean, type-safe project foundation without changing the product into a backend-dependent or over-engineered application.

### Files likely involved

- `package.json`
- `tsconfig.json`
- `app.json`
- `src/constants/appConfig.ts`
- `src/constants/routes.ts`
- `src/constants/storageKeys.ts`
- `src/types/common.ts`
- `src/types/user.ts`
- `src/types/module.ts`
- `src/utils/date.ts`
- `src/utils/id.ts`
- `src/utils/currency.ts`
- `src/utils/validation.ts`

### Specific tasks

- [ ] Confirm the existing Expo project starts on at least one supported platform.
- [ ] Add an `npm run typecheck` script using `tsc --noEmit`.
- [ ] Keep TypeScript strict mode enabled.
- [ ] Confirm the `@/*` path alias resolves files under `src/`.
- [ ] Define shared app configuration and route constants.
- [ ] Define centralized storage keys using the `jdb:` prefix.
- [ ] Add shared domain types before implementing feature state.
- [ ] Add small utilities for IDs, dates, yen formatting, and input validation as modules require them.
- [ ] Remove or replace Expo starter code incrementally rather than deleting everything at once.
- [ ] Check repository ignore rules before committing generated files or `node_modules`.

### Acceptance criteria

- `npm run typecheck` exists and passes.
- The Expo application still starts successfully.
- Shared constants and types have clear ownership and no circular imports.
- No feature screen contains duplicated route names or storage-key strings.
- No unrelated starter files are removed before replacements are ready.

### What not to do yet

- Do not add Supabase or authentication.
- Do not add API clients or backend configuration.
- Do not add OCR, image-picker, camera, or notification dependencies.
- Do not introduce a large state-management framework.
- Do not perform a full application rewrite.

## 2. Design System and Reusable Components

### Goal

Create a calm, accessible, Japan-inspired interface foundation that all MVP modules can reuse.

### Files likely involved

- `src/constants/theme.ts`
- `src/constants/colors.ts`
- `src/components/ui/ScreenContainer.tsx`
- `src/components/ui/AppCard.tsx`
- `src/components/ui/AppButton.tsx`
- `src/components/ui/AppTextInput.tsx`
- `src/components/ui/SectionHeader.tsx`
- `src/components/ui/InfoBanner.tsx`
- `src/components/ui/EmptyState.tsx`
- `src/components/ui/TagPill.tsx`
- `src/components/modules/ModuleCard.tsx`
- `src/components/modules/ReminderCard.tsx`
- `src/components/modules/ProgressCard.tsx`
- `src/components/modules/ChecklistItem.tsx`
- `src/components/modules/PhraseCard.tsx`
- `src/components/modules/ExpenseItem.tsx`

### Specific tasks

- [ ] Implement the README color palette as semantic theme tokens.
- [ ] Define the documented font sizes, spacing values, and corner radii.
- [ ] Use system fonts for the MVP.
- [ ] Build `ScreenContainer` with safe-area and scroll support.
- [ ] Build card, button, input, section-header, banner, empty-state, and tag primitives.
- [ ] Build module-specific reusable cards only when their first consumer is implemented.
- [ ] Support primary, secondary, outline, and danger button variants.
- [ ] Add pressed, disabled, loading, empty, error, and completed states where applicable.
- [ ] Keep button labels specific and human-readable.
- [ ] Add accessibility roles, labels, hints, and sufficiently large touch targets.
- [ ] Ensure status is communicated by text or icons, not color alone.

### Acceptance criteria

- Shared screens use theme tokens instead of scattered color and spacing literals.
- Buttons and inputs have consistent interaction states.
- Touch targets are at least approximately 44 by 44 points.
- Text remains readable and cards do not feel crowded on a narrow phone screen.
- Emergency styling uses red only for truly urgent actions.
- Components are reusable without containing feature-specific storage or business logic.

### What not to do yet

- Do not add a third-party UI framework solely for styling.
- Do not add custom fonts.
- Do not build every possible component before there is a real use for it.
- Do not add complex animation, glass effects, or decorative visual noise.
- Do not prioritize dark mode unless a complete accessible dark palette is intentionally defined.

## 3. Navigation and Expo Router

### Goal

Create predictable navigation with four main tabs and stack routes for individual tools.

### Files likely involved

- `src/app/_layout.tsx`
- `src/app/(tabs)/_layout.tsx`
- `src/app/(tabs)/index.tsx`
- `src/app/(tabs)/tools.tsx`
- `src/app/(tabs)/saved.tsx`
- `src/app/(tabs)/settings.tsx`
- `src/app/emergency/index.tsx`
- `src/app/move-in/index.tsx`
- `src/app/address/index.tsx`
- `src/app/expenses/index.tsx`
- `src/app/garbage/index.tsx`
- `src/app/clinic/index.tsx`
- `src/constants/routes.ts`

### Specific tasks

- [ ] Establish the four bottom tabs: Home, Tools, Saved, and Settings.
- [ ] Add a root stack for module screens opened from Home or Tools.
- [ ] Keep route files thin and delegate feature UI to `src/modules/`.
- [ ] Add typed, centralized route references where useful.
- [ ] Make every implemented module reachable without hidden gestures.
- [ ] Ensure Android back behavior and iOS navigation titles are sensible.
- [ ] Validate whether the existing unstable native-tabs implementation meets styling and web needs.
- [ ] Replace the Expo starter Explore tab only after the new tab structure works.

### Acceptance criteria

- Home, Tools, Saved, and Settings are always reachable from the tab bar.
- Opening a module and returning to its originating tab works correctly.
- Route files do not contain storage implementations or substantial business logic.
- No implemented module is orphaned or accessible only through a development link.
- Navigation works on the intended Expo platforms without route warnings.

### What not to do yet

- Do not add authentication or onboarding guards.
- Do not add deep-link flows beyond the existing Expo Router foundation.
- Do not create routes for future OCR, cloud sync, or backend administration.
- Do not add more tabs for individual modules.

## 4. Dashboard

### Goal

Give the user a calm, useful summary of what may help today without showing every module at once.

### Files likely involved

- `src/app/(tabs)/index.tsx`
- `src/modules/dashboard/DashboardScreen.tsx`
- `src/modules/dashboard/dashboard.types.ts`
- `src/components/modules/ReminderCard.tsx`
- `src/components/modules/ProgressCard.tsx`
- `src/components/modules/ModuleCard.tsx`
- `src/data/modules.ts`
- `src/hooks/useStoredState.ts`

### Specific tasks

- [ ] Show a friendly greeting using the locally saved display name when available.
- [ ] Show a short “Here’s what may help you today” introduction.
- [ ] Add one primary reminder or next-action card.
- [ ] Add quick access to Document Help, Clinic Phrase, and Emergency.
- [ ] Add compact summaries for expenses, move-in progress, and saved address.
- [ ] Add a limited Common Tools section instead of displaying all modules.
- [ ] Use mock/default content when no user data exists.
- [ ] Add loading and graceful fallback states while local data is being restored.
- [ ] Ensure dashboard cards navigate to their corresponding modules.
- [ ] Keep dashboard summaries derived from module data rather than maintaining duplicate records.

### Acceptance criteria

- The dashboard is useful on first launch with no stored data.
- Saved profile data changes the greeting.
- Checklist, expense, and address summaries reflect locally stored values.
- Urgent help is visible without scrolling through a complete tool catalog.
- The dashboard remains readable on a small mobile screen.

### What not to do yet

- Do not add remote feeds, weather, exchange rates, or live train data.
- Do not add AI-generated daily recommendations.
- Do not add push-notification status.
- Do not place all MVP modules on the first screen.

## 5. Settings and Local Profile

### Goal

Let users locally personalize the app and control their on-device data without requiring an account.

### Files likely involved

- `src/app/(tabs)/settings.tsx`
- `src/modules/settings/SettingsScreen.tsx`
- `src/types/user.ts`
- `src/hooks/useStoredState.ts`
- `src/services/storage/storage.ts`
- `src/constants/storageKeys.ts`

### Specific tasks

- [ ] Add editable display name.
- [ ] Add English and Taglish language preferences.
- [ ] Add prefecture, city, and optional ward fields.
- [ ] Add “already in Japan” or “moving soon” status if used for dashboard defaults.
- [ ] Store reminder preferences as local settings without scheduling notifications.
- [ ] Show a clear local-first privacy note.
- [ ] Add developer notes that identify mock-only integrations.
- [ ] Add a confirmation flow for deleting all local app data.
- [ ] Restore sensible defaults after local data is deleted.
- [ ] Validate and trim user-entered profile fields.

### Acceptance criteria

- Profile and settings persist after restarting the app.
- The dashboard can consume the saved display name and location.
- Language preference is represented consistently across the app.
- Deleting local data requires explicit confirmation and clears all `jdb:` keys.
- The screen clearly states that data remains on the device for this MVP.

### What not to do yet

- Do not add sign-up, login, email, or social authentication.
- Do not add cloud backup or sync controls that do not work.
- Do not request notification permission.
- Do not support Japanese UI localization unless it is separately scoped.

## 6. Emergency Checklist

### Goal

Provide immediate, readable emergency guidance and a locally persistent preparedness checklist.

### Files likely involved

- `src/app/emergency/index.tsx`
- `src/modules/emergency/EmergencyScreen.tsx`
- `src/data/mockEmergencyItems.ts`
- `src/hooks/useChecklist.ts`
- `src/components/modules/ChecklistItem.tsx`
- `src/types/common.ts`

### Specific tasks

- [ ] Show large emergency action cards for 119 and 110.
- [ ] Explain what each emergency number is for.
- [ ] Add an emergency-bag checklist using local mock/default items.
- [ ] Allow checklist items to be marked complete and persist locally.
- [ ] Add fields or guidance for embassy and important contacts.
- [ ] Provide a manual place to record an evacuation location if included.
- [ ] Add an appropriate emergency-information disclaimer.
- [ ] Keep non-urgent sections visually calm.
- [ ] Add empty, loading, and storage-error handling.

### Acceptance criteria

- Emergency numbers are visible and easy to tap or copy.
- Checklist progress persists after app restart.
- Emergency actions have accessible labels and are not communicated by color alone.
- The app does not claim that a manually entered evacuation place is verified.
- Safety guidance clearly directs users to local authorities for urgent situations.

### What not to do yet

- Do not automatically call emergency services without a deliberate user action.
- Do not request live location.
- Do not claim to find the nearest evacuation center.
- Do not provide AI-generated emergency, medical, legal, or immigration decisions.
- Do not schedule emergency reminders yet.

## 7. Move-in Checklist

### Goal

Guide users through common apartment and first-week tasks with persistent progress.

### Files likely involved

- `src/app/move-in/index.tsx`
- `src/modules/moveIn/MoveInChecklistScreen.tsx`
- `src/data/mockMoveInTasks.ts`
- `src/hooks/useChecklist.ts`
- `src/components/modules/ChecklistItem.tsx`

### Specific tasks

- [ ] Define a concise default set of move-in tasks.
- [ ] Group tasks into understandable stages or categories.
- [ ] Include city-hall registration, residence-card address update, utilities, banking, SIM/internet, and apartment setup where appropriate.
- [ ] Allow users to complete and reopen tasks.
- [ ] Persist completion state locally.
- [ ] Show progress as completed count and percentage.
- [ ] Add short descriptions for unfamiliar Japan-specific tasks.
- [ ] Add a disclaimer when processes may vary by municipality or personal status.

### Acceptance criteria

- Default tasks appear on first use.
- Completion state and progress persist after restart.
- Tasks can be understood without opening external documentation.
- Dashboard progress is derived from the same stored checklist.
- Municipality-dependent guidance is identified as general guidance.

### What not to do yet

- Do not add due-date notifications.
- Do not provide legal or immigration guarantees.
- Do not add city-specific workflow automation.
- Do not require an account or calendar integration.

## 8. Saved Address Formatter

### Goal

Help users store one practical address profile and view it in clear Japanese and English-style formats.

### Files likely involved

- `src/app/address/index.tsx`
- `src/modules/address/AddressFormatterScreen.tsx`
- `src/types/user.ts`
- `src/utils/validation.ts`
- `src/services/storage/storage.ts`
- `src/components/ui/AppTextInput.tsx`

### Specific tasks

- [ ] Add fields for postal code, prefecture, city, ward, street, building, and room number.
- [ ] Define deterministic formatting rules for the mock/local MVP.
- [ ] Show Japanese-order and English-order previews.
- [ ] Allow the formatted address to be copied.
- [ ] Save and restore the address locally.
- [ ] Support optional building, ward, and room fields.
- [ ] Validate required fields and basic postal-code formatting.
- [ ] Add clear guidance that the user should confirm official address spelling.

### Acceptance criteria

- A valid address can be entered, previewed, copied, saved, and restored.
- Optional empty fields do not produce malformed punctuation or spacing.
- Japanese and English-style outputs are visibly distinguished.
- Dashboard and Saved screens can read the same address record.
- The formatter does not claim postal or municipal verification.

### What not to do yet

- Do not add geocoding, map search, or postal-code lookup APIs.
- Do not add multiple-address cloud storage.
- Do not infer official kanji spellings using AI.
- Do not send address data off-device.

## 9. Expense Tracker

### Goal

Provide a simple yen-based expense log with useful weekly totals and category summaries.

### Files likely involved

- `src/app/expenses/index.tsx`
- `src/app/expenses/add.tsx`
- `src/modules/expenses/ExpensesScreen.tsx`
- `src/modules/expenses/expenses.types.ts`
- `src/modules/expenses/expenses.utils.ts`
- `src/hooks/useExpenses.ts`
- `src/components/modules/ExpenseItem.tsx`
- `src/utils/currency.ts`

### Specific tasks

- [ ] Support Food, Transport, Rent, Utilities, Shopping, Health, and Other categories.
- [ ] Add an expense with title, yen amount, category, date, and optional note.
- [ ] Validate positive whole-yen amounts and required fields.
- [ ] List recent expenses in a readable order.
- [ ] Allow expenses to be edited or deleted with confirmation.
- [ ] Persist all expense records locally.
- [ ] Show this-week total and largest category.
- [ ] Use simple progress bars or category totals instead of charts.
- [ ] Add empty, loading, and storage-error states.

### Acceptance criteria

- Expenses persist after app restart.
- Weekly totals and category summaries are calculated from stored records.
- Yen amounts are formatted consistently.
- Invalid or empty amounts cannot be saved.
- Dashboard expense summary matches the tracker.

### What not to do yet

- Do not add bank integrations.
- Do not add currency conversion or live exchange rates.
- Do not add recurring-payment automation.
- Do not add complex charts, budgets, receipt OCR, or cloud sync.

## 10. Garbage Helper

### Goal

Provide clear, visual garbage-sorting guidance using an explicitly mock local dataset.

### Files likely involved

- `src/app/garbage/index.tsx`
- `src/app/garbage/city.tsx`
- `src/modules/garbage/GarbageScreen.tsx`
- `src/modules/garbage/garbage.types.ts`
- `src/modules/garbage/garbage.utils.ts`
- `src/data/mockGarbageRules.ts`

### Specific tasks

- [ ] Define categories for burnable, non-burnable, plastic, PET bottles, cans, bottles, paper, and oversized waste.
- [ ] Create a small mock city or ward dataset.
- [ ] Show collection day, example items, and warnings for each category.
- [ ] Let the user select or confirm the mock location used by the guide.
- [ ] Persist selected location and relevant categories locally.
- [ ] Show a next-collection-style reminder using deterministic local mock rules.
- [ ] Clearly label all rules as sample guidance.
- [ ] Direct users to confirm rules on their municipality’s official website.
- [ ] Handle missing or unsupported location data gracefully.

### Acceptance criteria

- Categories are easy to scan and understand.
- Selected location persists locally.
- The app never presents mock rules as official.
- An unsupported location produces a helpful empty state.
- Dashboard garbage reminders use the same selected mock rules.

### What not to do yet

- Do not scrape or call municipal websites.
- Do not claim complete city or ward coverage.
- Do not schedule local or push notifications.
- Do not add cloud-maintained garbage datasets.

## 11. Clinic Phrase Helper

### Goal

Offer safe, situation-based Japanese clinic phrases with pronunciation and meaning.

### Files likely involved

- `src/app/clinic/index.tsx`
- `src/modules/clinic/ClinicScreen.tsx`
- `src/modules/clinic/clinic.types.ts`
- `src/data/mockClinicPhrases.ts`
- `src/components/modules/PhraseCard.tsx`

### Specific tasks

- [ ] Add situation cards such as fever, stomach pain, medicine, allergies, and explaining symptoms.
- [ ] Show Japanese text, romaji, and English or Taglish meaning.
- [ ] Add a copy action for each phrase.
- [ ] Add a visible sample-result or curated-phrase label.
- [ ] Allow useful phrases to be saved locally when Saved is implemented.
- [ ] Add a medical disclaimer and urgent-care guidance.
- [ ] Use language preference when selecting English or Taglish explanation text.
- [ ] Keep the flow situation-based rather than form-heavy.

### Acceptance criteria

- Every phrase includes Japanese, romaji, and a clear meaning.
- Copying a phrase works.
- The user can distinguish curated/mock help from medical advice.
- Urgent symptoms are directed to appropriate professional or emergency help.
- Saved phrases remain available offline.

### What not to do yet

- Do not diagnose symptoms.
- Do not recommend medication or dosage.
- Do not call a real AI provider.
- Do not add speech recognition, text-to-speech, or clinic search.

## 12. Mock AI Modules

### Goal

Build stable result interfaces for AI-assisted tools while keeping all behavior deterministic, local, and clearly mocked.

### Files likely involved

- `src/services/ai/mockAi.ts`
- `src/services/ai/ai.types.ts`
- `src/modules/document/DocumentHelperScreen.tsx`
- `src/modules/conversation/ConversationScreen.tsx`
- `src/modules/grocery/GroceryScannerScreen.tsx`
- `src/modules/work/WorkPhrasePracticeScreen.tsx`
- `src/data/mockWorkPhrases.ts`
- `src/types/common.ts`

### Specific tasks

- [ ] Define typed request and response shapes for mock AI operations.
- [ ] Implement deterministic `mockTranslateDocument()`.
- [ ] Implement deterministic `mockConversationHelp()`.
- [ ] Implement or reuse `mockGenerateClinicPhrase()`.
- [ ] Implement deterministic `mockAnalyzeGroceryLabel()`.
- [ ] Add curated work-phrase practice responses.
- [ ] Keep mock service logic outside route and screen files.
- [ ] Add a clear “sample result for now” notice to every mock-assisted screen.
- [ ] Support pasted text only for document and grocery modules.
- [ ] Add friendly mock loading and error states.
- [ ] Allow supported results to be saved locally.
- [ ] Keep result shapes suitable for replacement by a secure backend later.

### Acceptance criteria

- Mock results are repeatable and do not require internet access.
- No API key, network request, or external AI SDK exists in the mobile app.
- Screens render typed structured results rather than arbitrary text blobs.
- Mock notices and relevant safety disclaimers are visible.
- Saved mock results can be reopened offline.

### What not to do yet

- Do not add OpenAI or another AI SDK.
- Do not add API keys or environment variables for AI.
- Do not add OCR, image selection, camera access, audio, or speech recognition.
- Do not create Supabase Edge Functions or a backend placeholder that appears functional.
- Do not present generated content as official, guaranteed, or professional advice.

## 13. Local Storage and AsyncStorage

### Goal

Provide one reliable local persistence layer shared by all MVP modules.

### Files likely involved

- `package.json`
- `src/constants/storageKeys.ts`
- `src/services/storage/storage.ts`
- `src/services/storage/storage.types.ts`
- `src/hooks/useStoredState.ts`
- `src/hooks/useChecklist.ts`
- `src/hooks/useExpenses.ts`

### Specific tasks

- [ ] Add the official AsyncStorage package only when storage implementation begins.
- [ ] Define all storage keys centrally with the `jdb:` namespace.
- [ ] Implement typed JSON read, write, remove, and clear-app-data helpers.
- [ ] Catch storage and JSON parsing errors.
- [ ] Return safe defaults for missing or invalid local data.
- [ ] Avoid calling AsyncStorage directly from feature screens.
- [ ] Add `useStoredState` for common persistent-state behavior.
- [ ] Add focused hooks for checklist and expense behavior.
- [ ] Prevent state updates after a consuming component unmounts.
- [ ] Add timestamps to records that may later need migration or sync.
- [ ] Design a simple local schema-version or migration strategy before stored shapes become difficult to change.
- [ ] Ensure delete-local-data clears only Japan Daily Buddy keys.

### Acceptance criteria

- Profile, settings, address, expenses, checklists, garbage preferences, and saved results persist locally.
- Corrupt stored JSON does not crash the app.
- Storage failures produce a user-friendly fallback.
- Feature screens do not contain raw storage-key strings.
- Deleting app data does not call `AsyncStorage.clear()` on unrelated application data.

### What not to do yet

- Do not add Supabase, SQLite, Realm, or another database.
- Do not add cloud synchronization.
- Do not encrypt fields without a defined threat model and supported implementation plan.
- Do not store images, API keys, or sensitive remote-service credentials.

## 14. Manual QA Checklist

### Goal

Verify that the MVP is usable, persistent, accessible, and honest about its offline and mock behavior.

### Files likely involved

- `README.md`
- `MVP_TASKS.md`
- `package.json`
- All implemented routes, modules, components, hooks, and services

### Specific tasks

- [ ] Run `npm run typecheck`.
- [ ] Run `npm run lint`.
- [ ] Start the app with `npm run start`.
- [ ] Test Android behavior.
- [ ] Test iOS behavior when an iOS simulator or device is available.
- [ ] Perform a web smoke test if web remains a supported target.
- [ ] Test first launch with no stored data.
- [ ] Test app restart and data restoration.
- [ ] Test offline use after the app bundle has loaded.
- [ ] Test all tab and module navigation paths.
- [ ] Test Android back navigation.
- [ ] Test form validation and keyboard behavior.
- [ ] Test loading, empty, error, saved, completed, and deleted states.
- [ ] Test deletion confirmation and local-data reset.
- [ ] Test narrow phone layouts and larger text settings.
- [ ] Verify touch-target sizes and accessibility labels.
- [ ] Verify status is not communicated using color alone.
- [ ] Verify emergency actions are prominent but require intentional interaction.
- [ ] Verify every mock or unofficial data screen includes the appropriate notice.
- [ ] Verify medical, emergency, municipal, and AI disclaimers.
- [ ] Verify no network request is required for MVP functionality.
- [ ] Verify no API keys or secrets exist in the app bundle or repository.

### Acceptance criteria

- Type checking and linting pass.
- Core flows complete without crashes on supported mobile platforms.
- User-created data persists after app restart.
- The app remains useful without internet access.
- All implemented modules have loading, empty, error, and success handling where applicable.
- No mock data is presented as official or live information.
- No severe accessibility or small-screen layout issue remains in core flows.

### What not to do yet

- Do not treat web-only testing as sufficient for a mobile app.
- Do not skip destructive-action and storage-corruption cases.
- Do not release publicly based only on a development-mode smoke test.
- Do not add production analytics or crash-reporting tools during this phase.

## 15. Future Features Not For This Phase

### Goal

Keep later enhancements visible without allowing them to expand the local-first MVP scope.

### Files likely involved

No files should be added for these features during the current phase. Future work may eventually involve:

- `src/services/ocr/`
- `src/services/notifications/`
- `src/services/api/`
- Supabase Edge Functions
- Authentication and synchronization modules

### Specific tasks

- [ ] Keep image picker and camera support in Phase 2.
- [ ] Keep mock OCR service design in Phase 2.
- [ ] Keep local notifications in Phase 2.
- [ ] Keep real AI and OCR behind a secure backend in Phase 3.
- [ ] Keep privacy confirmation before sending text or images to external services in Phase 3.
- [ ] Keep optional Supabase authentication and cloud sync in Phase 4.
- [ ] Keep city/ward-specific verified datasets and personalization in Phase 5.
- [ ] Keep live train fare, exchange-rate, map, and municipal-data integrations outside the current MVP.
- [ ] Revisit these items only after the local-first acceptance criteria pass.

### Acceptance criteria

- Current MVP code contains no inactive production integration pretending to be complete.
- Future service boundaries can be introduced later without redesigning the visible module result interfaces.
- Product copy accurately describes current local and mock capabilities.
- Scope reviews can clearly distinguish current work from deferred work.

### What not to do yet

- Do not add Supabase Auth, database tables, Edge Functions, or cloud sync.
- Do not add real OpenAI, Google Vision, ML Kit, or another paid API.
- Do not add OCR, camera, image-picker, speech, or audio processing.
- Do not add local or push notifications.
- Do not add live garbage, train, maps, clinic, weather, or exchange-rate data.
- Do not force account creation.
- Do not send personal addresses, documents, clinic information, expenses, or images off-device.
