# Sensitive Data Sync Review

## Summary
This review documents the current privacy posture for Japan Daily Buddy before any future sync of sensitive data. The app is still intended to be local-first, and sensitive content should remain device-only unless the user explicitly opts in later.

## 1. Data Categories

### Low-risk
- Profile settings
- Language preference
- Beginner mode
- Reminder settings
- Garbage city/ward settings

### Medium-risk
- Expenses
- Saved phrases
- Saved address

### Sensitive
- Document summaries
- Grocery label scans
- AI history
- Pasted Japanese document text
- Grocery label raw text
- Image data
- Medical/clinic-related inputs

## 2. Current Sync Status

### Currently synced
- Profile/settings
- Expenses
- Saved phrases
- Garbage settings and trash reminders

### Not synced yet
- Document summaries
- Grocery scans
- AI history
- Images
- Full document text
- Raw grocery label text

## 3. Privacy Rules for Future Sync
- Do not sync sensitive data by default.
- User must explicitly enable sensitive data backup.
- Show a confirmation before enabling sensitive backup.
- Never sync image base64.
- Never sync Gemini API keys.
- Never sync raw backend secrets.
- Avoid storing full sensitive text unless the user intentionally saves it.
- AI history should store previews only by default.

## 4. User Consent Copy
Use this confirmation text before enabling sensitive backup:

> Sensitive backup may upload saved document explanations, grocery label explanations, and AI result previews to your account. Do not enable this if you want these items to stay only on this device.

## 5. Recommended Sync Order
1. Saved Document Summaries
2. Saved Grocery Scans
3. AI History previews only
4. Data not allowed for MVP sync

## 6. Data Not Allowed for MVP Sync
Do not sync:
- Image files
- Image base64
- Raw uploaded images
- Full pasted document text by default
- Full grocery label raw text by default
- Gemini API key
- Supabase service role key

## 7. Required App Changes Before Sensitive Sync
Before sensitive sync is allowed, the app should add:
- Sensitive backup toggle
- Separate confirmation modal
- Clear synced/local badges
- Delete cloud sensitive data option
- Export/delete local data option
- Privacy note in Settings

## 8. Notes
- This review is documentation only.
- It does not change app functionality.
- The app should remain local-first until sensitive sync is explicitly designed and approved.
