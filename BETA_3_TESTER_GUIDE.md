# Japan Daily Buddy Beta 3 Tester Guide

Thank you for testing Japan Daily Buddy. The app is a local-first daily-life helper for foreigners living in or moving to Japan.

## What Is Ready

- Home, Tools, Saved, and Settings
- Expense Tracker, Garbage Helper, Clinic Helper, Conversation Helper, and Work Phrase Practice
- Document Helper and Grocery Label Scanner with pasted text, camera/photo selection, and local sample results
- Emergency Guide, Move-in Checklist, local reminders, local export, and local deletion
- Optional Gemini text/image analysis when this build is configured for it
- Optional account and cloud backup when this build is configured for it

Train Pass Helper and Address Formatter are marked **Coming soon** and should not open. Full account deletion is also unavailable in Beta 3.

## How Data and Online Features Work

- The app saves data on your device first and works without signing in.
- Mock mode is the default and creates sample helper results locally.
- Choosing or taking a photo is real, but local photo reading creates sample Japanese text rather than reading the actual image.
- Gemini is optional. A Gemini action sends the pasted text or selected image to an online AI service.
- The app asks before each Gemini request by default. If confirmation is turned off in Settings, tapping the Gemini action sends without another prompt.
- Cloud backup is optional and requires a configured build plus sign-in.
- Signing in alone does not upload everything. Each supported backup category must be enabled.
- Sensitive backup is off by default. Document summaries, grocery scans, and AI history previews also require their own backup switch.
- Full document/grocery images are not included in cloud backup.

If Gemini or account services are missing from this build, the app should say they are unavailable in this build/configuration and keep local features working.

## What to Test

1. Complete onboarding and use the app in guest mode.
2. Save local expenses, phrases, document summaries, and grocery results; restart the app and confirm they remain.
3. Compare pasted-text mock results with photo-based sample results and check their labels.
4. If Gemini is available, test text and image actions with confirmation on, cancelled, and off.
5. If account services are available, test sign-up/sign-in, low-risk backup, sensitive-backup consent, category switches, Sync now, and deletion.
6. Deny camera/photo/notification permission and confirm the app offers a safe fallback.
7. Confirm sample garbage guidance and AI results are not presented as official facts.

## Feedback Questions

- Could you tell which data was local, backed up, or waiting for a required setting?
- Could you tell whether a result came from mock data, sample photo reading, Gemini text, or Gemini image analysis?
- Was it clear when text or an image would be sent online?
- Did unavailable configuration states make sense without blocking local use?
- Did anything crash, freeze, or lose data?
- Which screen or explanation was confusing?

## Bug Report Template

- Device model and Android/iOS version
- App build version
- Screen/module
- Account state: guest or signed in
- AI mode: mock or Gemini; confirmation on or off
- Backup state: off, low-risk on, sensitive on, and affected category
- Network state
- Steps to reproduce
- Expected and actual result
- Screenshot/video
- Severity: low, medium, high, blocker

Your feedback helps make Japan Daily Buddy safer, clearer, and more useful for daily life in Japan.
