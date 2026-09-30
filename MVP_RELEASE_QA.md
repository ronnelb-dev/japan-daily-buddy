# Japan Daily Buddy Beta Release QA

Use this checklist before creating a private Beta 3 build. The app is local-first and mock-first: core tools and saved data work without an account, while Gemini and cloud backup are optional, configuration-dependent paths.

## 1. Build and navigation

- [ ] `npm run typecheck` passes.
- [ ] The app opens on a clean install and after local data has been saved.
- [ ] Home, Tools, Saved, and Settings tabs open without route errors.
- [ ] Every Ready tool opens; Train Pass Helper and Address Formatter remain disabled and labeled Coming soon.
- [ ] No screen requires sign-in, Gemini, or cloud backup to use its local features.

## 2. Local-first data

- [ ] Profile, preferences, expenses, garbage location, checklist progress, saved phrases, document summaries, grocery scans, AI history, and reminder settings persist after restart.
- [ ] Guest mode remains usable when account services are unavailable or the user is signed out.
- [ ] Copy says data is stored locally first; it does not claim that enabled backup categories are local-only.
- [ ] Export local data excludes original images/uploads as described.
- [ ] Local deletion requires confirmation and does not delete cloud data or unrelated AsyncStorage keys.

## 3. Mock and sample behavior

- [ ] Mock mode is the default and works without internet.
- [ ] Document and grocery pasted-text helpers create clearly labeled sample/mock results.
- [ ] Photo library and camera flows show the selected image when permission is granted.
- [ ] Without Gemini image analysis, photo reading creates clearly labeled sample Japanese text; it is not described as real OCR.
- [ ] Garbage guidance is labeled sample data and tells users to confirm local rules.
- [ ] AI/helper history records its source as Mock, Mock photo reading, Gemini text, or Gemini image.

## 4. Gemini text and image paths

- [ ] If the Gemini backend is not configured, Settings and helper screens say it is unavailable in this build/configuration and keep mock mode usable.
- [ ] If configured, enabling Gemini exposes text and image actions without replacing the default mock action.
- [ ] With confirmation enabled, every Gemini text and image request asks before sending content online.
- [ ] With confirmation disabled, copy explains that tapping the Gemini action sends the request without a separate confirmation.
- [ ] Cancelling confirmation sends nothing and leaves local input intact.
- [ ] Offline, quota, timeout, invalid-response, and backend-error states offer mock mode as the fallback.
- [ ] Results and save messages identify Gemini text/image results correctly and never call them mock results.
- [ ] Document, food-safety, medical, work, and emergency disclaimers remain visible.

## 5. Account and cloud backup

- [ ] Account availability is derived from Supabase runtime configuration, not described as an unimplemented feature.
- [ ] An unconfigured build shows a clear unavailable state and keeps guest/local use available.
- [ ] A configured build supports sign-up, sign-in, sign-out, password reset, and persisted sessions.
- [ ] Signing in alone does not claim to upload local data.
- [ ] Expenses, saved phrases, and garbage settings remain local first and sync only after their backup category is enabled.
- [ ] Backup status copy distinguishes Guest mode, Cloud backup off, and Cloud backup on.
- [ ] Sync-now actions report errors without removing local data.

## 6. Sensitive backup

- [ ] Sensitive backup is off by default.
- [ ] It cannot be enabled without sign-in and an active cloud-backup state.
- [ ] Enabling it shows a confirmation explaining the affected categories.
- [ ] Document summaries, grocery scans, and AI history previews each require their own sync switch after sensitive backup is allowed.
- [ ] Document and grocery backups exclude full images and raw source text as stated.
- [ ] AI history backup contains previews only as stated.
- [ ] Disabling sensitive backup also leaves its category switches off.
- [ ] Sensitive cloud deletion and low-risk cloud deletion are presented separately from local deletion.

## 7. Permissions and reminders

- [ ] Camera/photo permission text describes local sample help and optional Gemini image analysis accurately.
- [ ] Denied camera or photo permission shows a friendly manual-text fallback.
- [ ] Notification permission is requested only after the user enables a reminder or runs the development test.
- [ ] Local reminders remain labeled as device-local and survive app restart.

## 8. Device QA

- [ ] Test the Android preview build on a physical device.
- [ ] Verify camera, photo picker, notification permission, offline restart, and app relaunch behavior.
- [ ] Verify the exact Beta 3 build environment separately from local `.env` values.
- [ ] Record any configuration-dependent path that could not be exercised; static checks alone are not full runtime QA.

## Current intentional limitations

- Local photo reading uses sample/mock OCR text.
- Garbage rules are sample data, not an official city/ward database.
- Train Pass Helper and Address Formatter are coming soon.
- Full account deletion is unavailable; local, low-risk cloud, and sensitive cloud deletion remain separate controls.
- Gemini and account/cloud features are unavailable in builds missing their required runtime configuration.
