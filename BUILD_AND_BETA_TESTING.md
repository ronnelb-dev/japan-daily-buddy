# Build and Beta Testing Guide

Use this guide to prepare Japan Daily Buddy for a private beta / internal preview build. This is for tester distribution only, not App Store or Google Play submission.

## Current build setup

- Expo app name: `japan-daily-buddy`
- Expo slug: `japan-daily-buddy`
- Android package: `com.ronnelsz.japandailybuddy`
- iOS bundle identifier: `com.ronnelsz.japandailybuddy`
- Private beta profile: `preview`
- Android preview build type: `apk`

## Before building

1. Install EAS CLI if needed:
   ```bash
   npm install -g eas-cli
   ```

2. Log in to Expo:
   ```bash
   eas login
   ```

3. Make sure the project is linked to the correct Expo account/project.

4. Run type checks:
   ```bash
   npm run typecheck
   ```

5. If Expo preflight checks are available in your environment, run them before building.

## Configure EAS

The repository already includes `eas.json` with:

- `development` for local development client builds
- `preview` for internal/private beta builds
- `production` for future store releases

For Android private beta testing, use the `preview` profile so testers can install an APK more easily.

## Build private beta artifacts

### Android preview build

```bash
eas build --profile preview --platform android
```

This is the main build to share with private beta testers.

### iOS preview build

```bash
eas build --profile preview --platform ios
```

Note: iOS device testing may require Apple Developer credentials and provisioning. If those are not set up yet, build and test Android first.

## Share the build with testers

After the build finishes, share:

- the EAS build link
- any install instructions for Android APK or iOS TestFlight/internal install
- a short tester note explaining that the app is local-first, mock-first, and not yet connected to real OCR or AI

## Record tester feedback

When testers try the build, ask them to report:

- device model
- OS version
- screen/module tested
- what they tapped
- what they expected to happen
- what actually happened
- screenshot or video if possible
- whether the issue blocks the demo or is just polish

## Safe beta reminders

- Do not submit to Google Play yet.
- Do not submit to the App Store yet.
- Do not add real AI, real OCR, Supabase, or cloud sync as part of the beta build.
- Keep the beta focused on stability, clarity, and local-first behavior.
