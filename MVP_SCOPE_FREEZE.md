# Japan Daily Buddy MVP Scope Freeze

This document freezes the current Japan Daily Buddy MVP scope before any private beta build. It reflects the app as a local-first Expo MVP and sets clear boundaries for what is included, what is not included, and what changes are allowed during beta.

## 1. Current MVP modules

The following modules are considered completed and part of the frozen MVP scope:

- Home Dashboard
- Tools screen
- Saved screen
- Settings screen
- Japan Expense Tracker
- Garbage Sorting and Collection Reminder
- Clinic Visit Helper
- Japanese Conversation Helper
- Work Phrase Practice
- Japanese Document Translator / Summarizer mock
- Conbini and Grocery Label Scanner mock
- Local Notifications
- Camera / Photo Picker
- Mock OCR wrapper
- Future AI/OCR backend plan

## 2. In-scope for private beta

The private beta focuses on the current local-first experience:

- Local-first data only
- Mock AI only
- Mock OCR only
- Sample garbage data only
- Local notifications
- Image picker / photo picker
- Saved phrases, saved document summaries, and saved grocery scans
- Privacy-first UX

## 3. Out-of-scope for private beta

These items are not included yet and should stay out of scope for the beta:

- Real OpenAI API
- Real OCR
- Google Vision
- Google ML Kit
- Supabase Auth
- Cloud sync
- Real Japan city/ward garbage database
- Real train API
- App Store public release

## 4. Beta success criteria

The beta is successful if:

- The app opens without crashing
- All main routes work
- Local data persists correctly
- Notifications work on at least one real device
- Image picker works
- Mock document and grocery flows work
- Testers understand the app purpose
- Testers can clearly identify which features are mock or sample-based

## 5. Rules during beta

During the beta, keep changes tightly controlled:

- Fix bugs only
- Improve unclear text only
- Do not add major new features
- Do not add real AI or OCR yet
- Do not add Supabase yet

## 6. Beta notes

- The app should remain calm, local-first, and privacy-first.
- The beta should validate stability and clarity, not expand scope.
- Any future AI/OCR/backend work should follow the separate future plan document and not be folded into the beta build.
