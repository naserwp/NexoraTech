# Phase 5A briefing automation readiness

Phase 5A provides a protected editorial management layer. It does not collect
news, call OpenRouter, generate images, publish automatically, send
notifications, or track user activity.

## Current schema mapping

The existing `briefings` schema supports the briefing date, title, slug,
executive summary, categories, actionable ideas, editorial notes, verification
and publication state, scheduling and publication timestamps, SEO title and SEO
description. `briefing_items` stores structured editorial sections and
`briefing_sources` stores HTTPS source URLs, source names, publication dates,
event dates and verification state. The generation ledger records bounded
operational status without storing prompts or raw provider responses.

The schema does not yet support briefing featured-media relationships, image alt
text, canonical overrides, Open Graph fields, X/Twitter fields, reading time,
notification suppression/delivery, personalization preferences, saved
briefings, followed topics, consent records or NexoraTech activity events.

## Required future boundaries

1. An approved-source registry and server-only collection worker with SSRF
   defenses, response limits, canonical URL handling and source retention.
2. A reviewed scheduler and idempotent daily-run ledger that retains failed
   quality checks as private drafts.
3. A structured-content and citation validation service, duplicate-content
   check and unsupported-claim review state.
4. A briefing-to-media relationship with required alt text and the established
   sanitized project-media lifecycle adapted through a separately reviewed
   design.
5. Explicit canonical, Open Graph, X/Twitter and structured-data mapping. These
   may be derived at render time where a database override is unnecessary.
6. A narrow automatic-publication function that checks sources, dates,
   verification, structured output, duplicate review, image/alt text and SEO
   readiness atomically. It must never publish solely because a schedule ran.
7. Consent-versioned notification preferences, topic/frequency/timezone choices,
   per-channel delivery records, suppression and unsubscribe controls. Email and
   browser push require separate provider and credential reviews.
8. Consent-versioned personalization restricted to NexoraTech activity. Signed-
   out preferences should remain local and anonymous; signed-in synchronization
   requires affirmative consent, RLS ownership, reset and disable controls.
   General browser history must never be accessed.

Each database change, scheduler, provider integration and automatic mutation
requires its own migration/security review. Until then, the Admin UI must show
these capabilities as unavailable and administrators must publish only through
the existing human-verification guards.
