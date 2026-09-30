# Japan Daily Buddy Beta Self-Test

Run this checklist on a physical Android phone before sharing Beta 3. Mark configuration-dependent sections skipped only after recording why they are unavailable in that build.

## 1. Install and navigation

- [ ] Install, open, close, and restart the preview build without a crash.
- [ ] Home, Tools, Saved, Settings, and every Ready module open correctly.
- [ ] Train Pass Helper and Address Formatter show Coming soon and do not navigate.

## 2. Local-first persistence

- [ ] Use the app without signing in.
- [ ] Save an expense, garbage location, phrase, document summary, and grocery result.
- [ ] Restart and confirm each item remains.
- [ ] Export local data and confirm original images are not included.
- [ ] Delete one local category and confirm unrelated local/cloud categories are unchanged.

## 3. Camera and sample photo reading

- [ ] Choose an image, take a photo, clear it, and test denied permission.
- [ ] Run Document and Grocery photo help without Gemini.
- [ ] Confirm the app labels generated text as sample/mock photo reading rather than actual OCR.
- [ ] Confirm the permission prompt mentions optional Gemini image analysis accurately.

## 4. Default mock helpers

- [ ] Clinic, Conversation, Work, Document, and Grocery helpers work in mock mode without internet.
- [ ] Result cards and AI history identify Mock or Mock photo reading correctly.
- [ ] Saved-result messages call them sample/mock results.

## 5. Gemini, if configured

- [ ] An unconfigured build shows Gemini unavailable and keeps mock mode usable.
- [ ] With Gemini enabled and confirmation on, test and cancel one text request and one image request.
- [ ] Confirm accepted text/image requests are labeled Gemini results and recorded correctly in history.
- [ ] Turn confirmation off and verify the copy warns that tapping Gemini sends without a separate prompt.
- [ ] Test offline/error/quota fallback without losing local input or saved data.

## 6. Account and cloud backup, if configured

- [ ] An unconfigured build shows account/cloud unavailable and keeps guest mode usable.
- [ ] Sign up/sign in/sign out/password reset work in a configured build.
- [ ] Signing in alone does not claim that local data was uploaded.
- [ ] Enable and sync one low-risk category; verify its status and Last synced value.
- [ ] Enable sensitive backup, then separately enable and sync document summaries, grocery scans, and AI history previews.
- [ ] Confirm full images/raw source text are not described as backed up.
- [ ] Test local deletion, low-risk cloud deletion, and sensitive cloud deletion separately.

## 7. Reminders and UX

- [ ] Notification permission is requested only after an enabling action.
- [ ] Test notification works; denied permission does not crash.
- [ ] Copy is readable and clearly distinguishes Local first, Cloud backup off/on, Sensitive backup off/on, Mock, and Gemini.
- [ ] Privacy notes and safety disclaimers remain visible.

## 8. Result

- [ ] Passed
- [ ] Failed
- [ ] Needs fixes before sharing

Record the device, build version, configuration-dependent sections tested/skipped, and exact steps for every failure.
