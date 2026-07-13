# Japan Daily Buddy Cloud Sync Plan

## Summary
Japan Daily Buddy should stay local-first for the MVP, with guest mode working fully offline and local AsyncStorage remaining the source of truth. Cloud sync should be introduced later as an opt-in Supabase feature after login, and users must explicitly choose whether to upload their existing local data.

This document is planning only. It does not change app behavior.

## Sync Principles
- Guest mode must continue to work offline.
- Local data remains the source of truth for the MVP.
- Cloud sync is optional and only available after login.
- The user must explicitly choose whether to upload local data.
- Local backups should exist before the first cloud sync so users can recover from mistakes.

## Data to Sync Later
Plan cloud sync for these local data groups:
- user profile
- saved address
- expenses
- garbage settings
- reminder settings
- saved phrases
- saved document summaries
- saved grocery scans
- AI history previews only

## Data Not to Sync By Default
Do not sync these fields by default:
- full sensitive document text
- image base64
- raw uploaded images
- Gemini API key
- private backend secrets

## Future Supabase Tables
Suggested table names and core fields:

### `profiles`
- `id`
- `user_id`
- `display_name`
- `language_preference`
- `prefecture`
- `city`
- `ward`
- `beginner_mode`
- `updated_at`

### `expenses`
- `id`
- `user_id`
- `amount`
- `category`
- `note`
- `date`
- `payment_method`
- `updated_at`

### `saved_phrases`
- `id`
- `user_id`
- `source_module`
- `situation`
- `japanese`
- `romaji`
- `english_meaning`
- `taglish_meaning`
- `notes`
- `updated_at`

### `saved_document_summaries`
- `id`
- `user_id`
- `source_module`
- `title`
- `input_preview`
- `result_preview`
- `warnings`
- `disclaimer`
- `updated_at`

### `saved_grocery_scans`
- `id`
- `user_id`
- `source_module`
- `title`
- `input_preview`
- `result_preview`
- `warnings`
- `disclaimer`
- `updated_at`

### `garbage_settings`
- `id`
- `user_id`
- `prefecture`
- `city`
- `ward`
- `trash_reminder_enabled`
- `updated_at`

### `reminder_settings`
- `id`
- `user_id`
- `trash_reminders_enabled`
- `trash_reminder_evening_time`
- `trash_reminder_morning_time`
- `move_in_reminders_enabled`
- `emergency_bag_reminder_enabled`
- `weekly_expense_review_enabled`
- `weekly_expense_review_day`
- `weekly_expense_review_time`
- `updated_at`

### `ai_history`
- `id`
- `user_id`
- `source_module`
- `result_source`
- `title`
- `input_preview`
- `result_preview`
- `saved_result_id`
- `created_at`
- `warnings`
- `disclaimer`

## Migration Flow
When the user logs in later:
1. Ask whether they want to keep local-only mode or enable cloud backup.
2. If they choose cloud backup, upload the selected local data groups.
3. Show a clear privacy warning before uploading anything sensitive.
4. Keep the local copy in place unless the user explicitly chooses to manage or remove it.

## Conflict Handling
- Use the newest `updatedAt` value as the simple MVP conflict rule.
- Keep a local backup before the first sync so the user can revert if needed.

## Notes for Future Implementation
- Cloud sync should be added only after the local auth MVP is stable.
- Sync should stay opt-in and should not block guest mode or local usage.
- The app should continue to function if sync is unavailable or partially fails.
