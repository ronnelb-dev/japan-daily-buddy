# Garbage Data Verification Guide

This guide explains how to safely add real city- and ward-specific garbage rules to Japan Daily Buddy.

## 1. Required Source Information

For every city or ward dataset, collect and record all of the following:

- Official city or ward source URL
- Source name
- Date checked
- Person who checked
- Notes about uncertainty

If a rule is not fully confirmed, keep that uncertainty visible in the notes and in the data status.

## 2. Data Status

Use these statuses consistently:

- `sample`: Demo data only. Not verified against an official source.
- `needsVerification`: Added to the app, but not confirmed yet.
- `verified`: Checked against an official source and considered confirmed at the time of review.

Do not use `verified` unless the rule set was actually checked against an official city or ward source.

## 3. Verification Checklist

For each location, verify the following before marking the dataset as `verified`:

- Burnable collection days
- Non-burnable collection days
- Plastic rules
- PET bottle rules
- Cans and bottles rules
- Paper and cardboard rules
- Oversized garbage instructions
- Dangerous and hazardous items
- Preparation rules
- Collection time notes
- Special warnings

If any part is unclear, keep the dataset as `needsVerification` and add a note about the uncertainty.

## 4. Update Policy

- Re-check important city data every 3 to 6 months.
- Show `lastCheckedAt` in the app so testers can see how recent the information is.
- Never hide uncertainty from users.
- If a city or ward changes its garbage rules, update the dataset as soon as the change is confirmed.

## 5. User-Facing Disclaimer

Use this recommended copy in the app when showing city or ward garbage rules:

> Please confirm with your local city or ward before disposal. Rules may change.

## 6. Practical Rules

- Start with a small curated set of locations.
- Prefer official city or ward sources over unofficial summaries.
- If a rule is difficult to confirm, keep it visible as unverified instead of guessing.
- Preserve sample fallback data so the app still works if a verified dataset is incomplete.

