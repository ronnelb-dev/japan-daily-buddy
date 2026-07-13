# Japan Daily Buddy MVP Release QA

Use this checklist before adding camera, OCR, real AI, Supabase, train APIs, or other post-MVP features.

Japan Daily Buddy should remain a calm, local-first Expo MVP. Data should stay on device through AsyncStorage, and mock/helper modules should work without backend services.

## 1. App launch

- [ ] App opens without crashing on first launch.
- [ ] App opens without crashing after local data has been saved.
- [ ] Bottom tabs appear and work:
  - [ ] Home
  - [ ] Tools
  - [ ] Saved
  - [ ] Settings
- [ ] Header/floating navigation works where available.
- [ ] In-page buttons and cards navigate correctly.
- [ ] No built route opens a blank or broken screen.
- [ ] Coming-soon modules are clearly disabled and do not navigate to missing routes.

## 2. Home Dashboard

- [ ] Dashboard loads without crashing.
- [ ] Friendly greeting appears.
- [ ] Expense summary appears correctly:
  - [ ] Empty expense state appears when no expenses exist.
  - [ ] Weekly total updates after adding expenses.
  - [ ] Monthly total updates after adding expenses.
  - [ ] Biggest spending category appears when expenses exist.
- [ ] Trash reminder appears correctly:
  - [ ] Empty location state appears when no garbage location is selected.
  - [ ] Selected location appears after choosing a sample location.
  - [ ] Next collection category/day appears from mock rules.
  - [ ] `View trash guide` or `Set location` opens Garbage Helper.
- [ ] Reminder status appears correctly:
  - [ ] Shows `Reminders off` when no reminders are enabled.
  - [ ] Shows `Reminders enabled` when any reminder is enabled.
  - [ ] `Manage reminders` opens Settings.
- [ ] Emergency quick access opens Emergency Guide if available.
- [ ] Move-in progress appears and opens Move-in Checklist if available.
- [ ] Saved address card appears only when a saved/sample address is available.
- [ ] Quick access cards navigate correctly:
  - [ ] Clinic Helper
  - [ ] Conversation Helper
  - [ ] Document Helper
  - [ ] Grocery Label Helper
  - [ ] Work Phrase Practice if shown

## 3. Tools

Check every ready tool opens correctly. Coming-soon tools should be visibly disabled.

- [ ] Expense Tracker opens correctly.
- [ ] Garbage Helper opens correctly.
- [ ] Clinic Helper opens correctly.
- [ ] Conversation Helper opens correctly.
- [ ] Work Phrase Practice opens correctly.
- [ ] Document Helper opens correctly.
- [ ] Grocery Label Helper opens correctly.
- [ ] Emergency Guide opens correctly if available.
- [ ] Move-in Checklist opens correctly if available.
- [ ] Address Formatter is either available and opens correctly, or clearly marked coming soon.
- [ ] Train Pass Helper is either available and opens correctly, or clearly marked coming soon.
- [ ] Each ready tool card has:
  - [ ] Icon or emoji fallback
  - [ ] Clear title
  - [ ] Short friendly description
  - [ ] Correct route

## 4. Saved

- [ ] Saved screen opens without crashing.
- [ ] Saved phrases section appears.
- [ ] Saved document summaries section appears.
- [ ] Saved grocery scans section appears.
- [ ] Saved address section appears if a saved address is available.
- [ ] Future saved emergency contacts placeholder appears.
- [ ] Empty saved phrases state appears when no phrases are saved:
  - [ ] `No saved phrases yet. Save useful Japanese phrases so you can find them quickly later.`
- [ ] Empty saved document summaries state appears when none exist.
- [ ] Empty saved grocery scans state appears when none exist.
- [ ] Saving a Clinic phrase makes it appear in Saved.
- [ ] Saving a Conversation phrase makes it appear in Saved.
- [ ] Saving a Work phrase makes it appear in Saved.
- [ ] Saved phrase copy button works.
- [ ] Saved phrase remove action works.
- [ ] Saved document summary remove action works.
- [ ] Saved grocery scan remove action works.
- [ ] Search/filter works for saved phrases if available.

## 5. Settings

- [ ] Settings screen opens without crashing.
- [ ] Local profile form works:
  - [ ] Display name saves.
  - [ ] Empty display name shows validation.
  - [ ] Saved display name updates Home greeting.
- [ ] Language preference saves:
  - [ ] English
  - [ ] Taglish
  - [ ] Japanese preference
- [ ] City/ward settings save:
  - [ ] Prefecture
  - [ ] City
  - [ ] Ward
- [ ] Beginner mode toggle saves.
- [ ] Reminder settings appear:
  - [ ] Trash reminders
  - [ ] Move-in task reminders
  - [ ] Emergency bag monthly reminder
  - [ ] Weekly expense review reminder
- [ ] Privacy note explains data stays on device for the MVP.
- [ ] Delete local data button requires confirmation.
- [ ] Delete local data resets local app data safely.
- [ ] Delete local data does not call `AsyncStorage.clear()` for unrelated app data.

## 6. Local storage

- [ ] Data persists after app restart:
  - [ ] Profile
  - [ ] Settings preferences
  - [ ] Expenses
  - [ ] Garbage location
  - [ ] Emergency checklist progress
  - [ ] Move-in checklist progress
  - [ ] Saved phrases
  - [ ] Saved document summaries
  - [ ] Saved grocery scans
  - [ ] Reminder settings
- [ ] Delete local data clears Japan Daily Buddy storage keys.
- [ ] Empty storage does not crash the app.
- [ ] Invalid/corrupted storage data does not crash the app.
- [ ] Invalid/corrupted storage data shows a friendly empty/error state where appropriate.
- [ ] All persistent app data uses centralized `STORAGE_KEYS`.

## 7. Notifications

Manual notification testing should be done on a real device or emulator. Web-only testing is not enough.

- [ ] App does not ask notification permission on first launch.
- [ ] Permission is requested only when enabling a reminder or sending a development test notification.
- [ ] Denied permission shows a friendly message.
- [ ] Denied permission does not crash the app.
- [ ] Enable/disable toggles work:
  - [ ] Trash reminders
  - [ ] Emergency bag monthly reminder
  - [ ] Weekly expense review reminder
- [ ] Move-in task reminders are disabled or clearly marked pending if task due dates do not exist yet.
- [ ] Development-only `Send test notification` button is clearly labeled.
- [ ] Test notification appears on a device/emulator.
- [ ] Old notifications are cancelled before rescheduling.
- [ ] Duplicate notifications are avoided.
- [ ] Scheduled notification IDs are stored locally when needed.
- [ ] Reminder settings persist after app restart.
- [ ] Trash reminders use selected garbage location and mock garbage rules.
- [ ] Trash reminders schedule:
  - [ ] Evening before collection day
  - [ ] Morning of collection day
- [ ] Weekly expense review reminder schedules weekly.
- [ ] Emergency bag reminder schedules monthly.
- [ ] Delete local data cancels scheduled local notifications.
- [ ] No push notification tokens are requested or stored.

## 8. UI/UX

- [ ] Text is readable on small phone screens.
- [ ] Important buttons are easy to tap.
- [ ] Touch targets feel large enough for mobile use.
- [ ] Spacing feels calm and not crowded.
- [ ] Cards use white rounded surfaces on warm off-white background.
- [ ] Primary actions use the soft Japan red palette.
- [ ] Descriptions are short, friendly, and beginner-friendly.
- [ ] Empty states explain what to do next.
- [ ] Error states are calm and non-scary.
- [ ] Loading states appear where data or storage may take time.
- [ ] Emergency actions are easy to find but not visually overwhelming.
- [ ] Screens do not feel like a government portal or dense productivity app.

## 9. Offline behavior

- [ ] App opens without internet.
- [ ] Bottom tabs and local routes work without internet.
- [ ] Local data still loads without internet.
- [ ] Expense Tracker works without internet.
- [ ] Garbage Helper works with mock rules without internet.
- [ ] Saved items work without internet.
- [ ] Mock AI features work without internet:
  - [ ] Clinic phrases
  - [ ] Conversation Helper
  - [ ] Document Helper
  - [ ] Grocery Label Helper
- [ ] No screen blocks the user because of missing network access.

## 10. Known limitations

- [ ] AI features use mock AI only.
- [ ] Document analysis is mock/manual-paste only.
- [ ] Grocery label analysis is mock/manual-paste only.
- [ ] Garbage rules are sample mock data only.
- [ ] Local notifications are device-local only.
- [ ] Move-in reminders do not schedule real due-date reminders until move-in tasks have due dates.
- [ ] No real OCR yet.
- [ ] No camera or image picker yet.
- [ ] No file upload yet.
- [ ] No Supabase sync yet.
- [ ] No account login yet.
- [ ] No backend scheduling yet.
- [ ] No real OpenAI API yet.
- [ ] No Google Vision API yet.
- [ ] No real train API yet.
- [ ] No official city/ward garbage database yet.
- [ ] No hospital search or maps yet.
