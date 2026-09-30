# Build and Beta Testing Guide

Use this guide to prepare Japan Daily Buddy Beta 3 for private/internal distribution. It does not cover App Store or Google Play submission.

## Current build setup

- Expo app name and slug: `japan-daily-buddy`
- Android package: `com.ronnelsz.japandailybuddy`
- iOS bundle identifier: `com.ronnelsz.japandailybuddy`
- Private beta profile: `preview`
- Android preview artifact: APK

## Capability model

The app is local-first and mock-first. Core tools and saved data work in guest mode. Local photo reading produces sample text, not real OCR. Gemini text/image analysis and Supabase account/cloud backup are supported only when their runtime configuration is present.

| Capability | Default | Additional requirements |
| --- | --- | --- |
| Local tools and saved data | Available | None |
| Mock/sample helper results | Available | None |
| Camera and photo selection | Available on supported devices | Device permission |
| Gemini text/image analysis | Off | Backend URL, public request credential when required, reachable backend, server-side Gemini secret, network, quota |
| Account and cloud backup | Off | Supabase URL and public key, network, sign-in |
| Sensitive backup | Off | Cloud backup active, explicit sensitive-backup consent, category switch |

## Before building

1. Install and sign in to EAS CLI if needed.
2. Confirm the project is linked to the correct Expo project.
3. Run:

   ```bash
   npm install
   npm run typecheck
   ```

4. Confirm the intended Beta 3 EAS environment contains the required public configuration. Do not assume local `.env` values are present in a remote build.
5. Confirm the Gemini backend has its server-side secret. Never place `GEMINI_API_KEY` in `app.json`, `eas.json`, or an `EXPO_PUBLIC_*` value.
6. Decide which optional paths the build is expected to expose and record unavailable paths in the tester note.
7. Run available Expo preflight checks without allowing tools to rewrite dependencies unexpectedly.

The current local checkout has client-side Gemini routing configured but no `EXPO_PUBLIC_SUPABASE_URL`. That means local account/cloud UI should show an unavailable-configuration state. A remote EAS build may differ and must be checked independently.

## Build private beta artifacts

```bash
eas build --profile preview --platform android
```

For iOS, use:

```bash
eas build --profile preview --platform ios
```

iOS device distribution requires appropriate Apple credentials and provisioning.

## Tester handoff

Share the build link, installation instructions, and a short capability note that says:

- local data and mock/sample helpers work without signing in;
- photo selection is real, but local photo reading uses sample text;
- Gemini sends chosen text/images online only through an explicit Gemini action, with a separate confirmation when that setting is enabled;
- account and cloud backup are optional and may be unavailable in builds without Supabase configuration;
- sensitive backup is off by default.

Ask testers to report device model, OS version, build version, screen, exact steps, expected/actual result, screenshot/video, and severity.

## Release boundaries

- Do not submit this private build to an app store.
- Do not expose private service secrets in the app bundle.
- Do not describe sample OCR, sample garbage rules, Gemini output, or beta cloud sync as official or guaranteed.
- Do not force sign-in, cloud backup, sensitive backup, or Gemini use.
- Keep Train Pass Helper, Address Formatter, and full account deletion labeled unavailable until their behavior exists.
