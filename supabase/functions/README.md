# Supabase Edge Functions

This folder contains the future Gemini-backed AI foundation for Japan Daily Buddy.

Current behavior:

- The mobile app is still mock-first and local-first.
- These functions are not connected to the React Native app yet.
- OCR is not implemented yet.
- Images are not uploaded yet.

Environment variables required by the AI functions:

- `GEMINI_API_KEY`
- `GEMINI_MODEL` (optional, defaults to `gemini-2.5-flash`)

Never store `GEMINI_API_KEY` in the React Native app, `app.json`, `eas.json`, or any `EXPO_PUBLIC_*` variable.
