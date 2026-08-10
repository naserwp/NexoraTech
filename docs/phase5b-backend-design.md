# Phase 5B backend design

Phase 5B extends the existing editorial and approved-administrator model. It does
not introduce a second publication workflow and does not enable collection,
generation, scheduling, automatic publication, tracking or notification
delivery.

## Reused contracts

- `briefings`, `briefing_items` and `briefing_sources` remain the editorial
  hierarchy and retain the existing publication and mutation guards.
- `media_assets` remains the only authorized media catalogue. A briefing may
  reference a published public asset; Phase 5B does not touch Storage objects.
- `briefing_generation_runs` remains the future daily-run idempotency ledger.
- `private.is_approved_admin()`, request-bound server sessions and `audit_logs`
  remain the administrator authorization and audit boundary.
- `experience_entries` remains confidentiality-first and stores no employer,
  client, product or domain identifier.

## Additive contracts

Briefings receive optional featured-media, alt text, attribution, canonical,
Open Graph, X/Twitter, structured-data type and reading-time fields. Items and
sources receive reviewer notes; sources receive stable ordering. Experience
entries receive stable ordering.

User-owned notification and personalization preference rows default to disabled.
Consent must be explicit and versioned. Withdrawing consent requires clearing
followed topics and reading preferences. Saved briefings are limited by RLS to
published, verified briefings. A read-only delivery ledger provides future
idempotency without enabling delivery or granting a mutation path.

## Security and rollback

Every new exposed table has RLS and explicit least-privilege grants. Anonymous
access is absent. Preference mutations are limited to `auth.uid()`. The delivery
ledger has no authenticated mutation grant. No service-role grant is added.
The migration is additive and transactional; rollback before release is the
transaction boundary. Later removal requires a separately reviewed migration.

Publication remains human initiated and must pass the existing database guard
plus application quality checks. Scheduling, provider calls, delivery workers,
browser permission requests and activity collection remain disabled.
