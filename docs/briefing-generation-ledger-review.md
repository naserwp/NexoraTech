# Briefing Generation Ledger Security Review

Phase 4C introduces a server-only, administrator-requested draft-generation
foundation. The migration is prepared for review only and must not be applied
without separate authorization.

## Trust boundary

- The API route revalidates the current Supabase session and approved-admin
  profile before reading the request body.
- The browser supplies only an idempotency UUID, briefing date, and bounded
  source packets. It cannot supply prompts, models, provider settings, database
  identity, publication state, verification state, or output metadata.
- OpenRouter credentials and model configuration remain server-only.
- Source notes are untrusted data. The fixed prompt explicitly prevents them
  from becoming instructions, and angle brackets are escaped in the serialized
  JSON so source text cannot terminate the prompt delimiter.
- All tests inject a synthetic provider and database boundary. No test reads
  the real OpenRouter key or performs network access.

## Request contract

The JSON body is limited to 65,536 bytes. It contains 1–12 exact source packet
objects. URLs must use HTTPS without credentials, fragments, local hosts, or IP
literals. Source names are limited to 200 characters, notes to 4,000,
administrator context to 1,000, and combined notes/context to 30,000. Dates are
real `YYYY-MM-DD` values. Topics use the existing seven-value allowlist.
Unknown fields, duplicate canonical URLs, control characters, and recognizable
credential material are rejected.

The normalized serialized source packet is additionally limited to 40,000
characters so the fixed prompt always remains below the Phase 4B prompt bound.

Event date remains required because `public.briefing_sources.event_date` is
non-null. The generator must never invent an unknown event date.

## Ledger and quota

`public.briefing_generation_runs` stores bounded operational metadata only. It
does not store prompts, source text, provider bodies, raw errors, headers, or
credentials. `(requested_by, idempotency_key)` is unique. Reusing a key with a
different request digest fails. A transaction advisory lock serializes quota
and duplicate checks per administrator and UTC day.

The database accepts a configured limit only from 1 through 5, so application
configuration can lower but never raise the durable five-run maximum. Every new
reservation counts even if generation fails. Replays do not count again. A
running record older than ten minutes is reported as stale but is not mutated,
retried, or cleaned automatically in this phase.

Attempt metadata is internally consistent: two attempts always means the
configured fallback was used, while zero or one attempt means it was not.

## Database security

RLS permits an approved administrator to select only their own runs. Direct
insert, update, and delete access is revoked from anonymous, authenticated, and
service roles. Three `SECURITY DEFINER` functions perform reservation,
completion, and safe failure recording. They have fixed search paths, derive
identity from `auth.uid()`, re-run `private.is_approved_admin()`, and are
executable only by `authenticated`.

The completion function locks the owned run and creates the briefing, items,
sources, run completion, and audit entry in one transaction. The parent remains
`draft` and `unverified`; all children remain `unverified`. Generated source
attribution must exactly match the transient bounded source manifest. Existing
publication guards and the one-real-briefing-per-date constraint remain
unchanged.

## Safe outputs and auditing

The route returns only run ID, optional draft ID, and an allowlisted status, or
an allowlisted error code. Audit rows contain status, draft ID where relevant,
attempt count, fallback use, and safe failure classification. They contain no
source text, prompt, token/cost detail, provider response, or raw error.

## Deferred work

- Applying and catalog-verifying the migration
- Live OpenRouter requests or model selection
- Automated stale-run recovery and retention cleanup
- Administrator or public UI
- Verification, approval, scheduling, and publication
- Supporting unknown event dates
