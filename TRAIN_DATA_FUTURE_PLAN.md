# Train Fare / Commuter Pass Helper Future Plan

## Purpose
This document explains how Japan Daily Buddy can improve train fare and commuter pass guidance in the future without overbuilding the current MVP.

The current helper is intentionally simple:
- manual user input
- sample route data
- a break-even calculator
- user confirmation of prices from external sources before buying a commuter pass

## Current MVP Approach
The current Train Fare / Commuter Pass Helper should stay:
- mock-first
- manual-data-first
- beginner-friendly
- clearly labeled as an estimate

For now, users should:
- enter departure and arrival stations manually
- optionally choose a sample route
- compare one-way fare and commuter pass prices
- review the break-even result
- confirm actual prices externally before making a purchase decision

## Future Options
Possible future improvements, in a safe order of complexity:

- official train operator links
- curated route and fare datasets
- station autocomplete
- route history for saved searches
- pass recommendation based on commute schedule
- real route/fare API support if a reliable and affordable source becomes available

These are future considerations only. They should not be added until the product need is clear and the data source is trustworthy.

## Data Safety Rules
Any future train data should follow these rules:

- always show `sourceName` and `lastCheckedAt` for manually curated fare data
- do not present sample data as official
- warn users to confirm prices before buying a commuter pass
- clearly separate sample, curated, and official data sources
- prefer source links over hidden assumptions

The UI should make it obvious when a result is an estimate, a manual entry, or a verified source reference.

## Suggested Future Data Model
If the helper grows beyond the current MVP, a route record should be able to store:

- station
- operator
- route
- fare
- pass prices
- `sourceUrl`
- `sourceName`
- `lastCheckedAt`
- `dataStatus`

Suggested data status values:
- `sample`
- `needsVerification`
- `verified`

## Non-Goals
Do not add these yet:

- real train API integration
- automatic web scraping
- route autocomplete powered by live lookup
- payments
- claims that sample prices are official

## Recommendation
Keep the current helper lightweight until there is a clear reason to add a real data source. When the app is ready, start with curated route records and official operator links before considering a live API.
