# Japan Daily Buddy Beta 2 Changelog

## Beta 2 Summary

Beta 2 introduced the optional online paths that continue into Beta 3. The app remained local-first and mock-first: guest mode and local sample helpers did not require online services.

## Added Since Beta 1

- Gemini text and image analysis through a configured backend
- Per-request AI usage limits and local AI/helper history
- Supabase email/password authentication when configured
- Optional cloud backup for supported low-risk categories
- Separately enabled sensitive backup for document summaries, grocery scans, and AI history previews
- Local data export
- Separate local, low-risk cloud, and sensitive cloud deletion controls

## Important Clarifications

- Gemini, authentication, and cloud backup are supported paths, but a build without their runtime configuration shows them as unavailable and continues in guest/mock mode.
- Selecting or taking a photo is supported. Local photo reading still generates sample text; Gemini image analysis is the optional online image path.
- Mock mode remains the default. Gemini runs only when the user chooses a Gemini action.
- Gemini text or images are sent online after confirmation when confirmation is enabled. If a tester turns that setting off, tapping the Gemini action sends without a separate prompt.
- Signing in does not upload every local record automatically. Only enabled backup categories can sync.
- Sensitive backup remains off by default and each sensitive category has its own switch.

## Still Mock or Limited

- Garbage guidance uses sample data and must be confirmed with the city or ward.
- Local document/grocery photo reading is sample/mock OCR.
- Train Pass Helper and Address Formatter are coming soon.
- Gemini output can be incomplete or inaccurate and is not official advice.
- Full account deletion is not available; the existing local and cloud deletion controls remain available.

## Tester Focus

- Mock results versus Gemini text/image results
- Configured versus unavailable account/Gemini states
- Sign-in and sign-out
- Low-risk and sensitive backup consent
- Manual sync, restore, export, and deletion
- Image permissions and sample photo reading
- Reminders and saved items

Please report crashes, unclear source labels, AI mistakes, sync issues, privacy concerns, and configuration states that are described incorrectly.
