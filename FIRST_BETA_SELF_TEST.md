# Japan Daily Buddy First Beta Self-Test

Use this checklist on your own Android phone before sharing the build with testers. The goal is to catch obvious issues early and make sure the private beta is stable enough for other people to try.

## 1. Install test

- [ ] Install the Android preview build
- [ ] Open the app
- [ ] Restart the app
- [ ] Confirm the app does not crash

## 2. Core navigation

- [ ] Home tab opens correctly
- [ ] Tools tab opens correctly
- [ ] Saved tab opens correctly
- [ ] Settings tab opens correctly
- [ ] Every module opens correctly from Home and Tools

## 3. Data persistence

- [ ] Add an expense
- [ ] Save a garbage location
- [ ] Save a phrase
- [ ] Save a document summary
- [ ] Save a grocery scan
- [ ] Close the app and reopen it
- [ ] Confirm the data is still there

## 4. Notifications

- [ ] Enable reminders
- [ ] Permission flow works correctly
- [ ] Denied permission does not crash the app
- [ ] Test notification works
- [ ] Reminders can be disabled

## 5. Camera / photo picker

- [ ] Choose an image from the gallery
- [ ] Take a photo
- [ ] Deny permission and confirm the app handles it safely
- [ ] Clear the selected image
- [ ] Confirm mock OCR still works

## 6. Mock helper flows

- [ ] Clinic phrase helper
- [ ] Conversation phrase helper
- [ ] Work phrase practice
- [ ] Document Helper with pasted text
- [ ] Document Helper with image / mock OCR
- [ ] Grocery Helper with pasted text
- [ ] Grocery Helper with image / mock OCR

## 7. UX check

- [ ] Text is readable
- [ ] Buttons are easy to tap
- [ ] The design feels calm and friendly
- [ ] Mock features are clearly labeled
- [ ] Privacy notes are visible

## 8. Pass / fail

- [ ] Passed
- [ ] Failed
- [ ] Needs fix before tester sharing

## Notes

- If anything crashes, freezes, or feels confusing, write down the screen name and what you tapped.
- If a feature works but the wording is unclear, note that too — small text fixes can make the beta much easier to use.
