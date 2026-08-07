# Project media private-staging cleanup worker

## Scope and status

This milestone prepares, but does not apply, the private-staging cleanup schema and worker. It does not contact Supabase, inspect or mutate live rows or objects, configure Vercel, or run cleanup.

## Schema design

`project_media_cleanup_jobs` is a separate, append-only migration-backed cleanup ledger keyed by `upload_id`. Its foreign key to `project_media_uploads` uses `ON DELETE RESTRICT`. The ledger records a constrained state, bounded attempt count, UUID lease token, lease expiry, next attempt, sanitized error code, and timestamps.

RLS is enabled with no policies. Direct access is revoked from `PUBLIC`, `anon`, `authenticated`, and `service_role`. Three `SECURITY DEFINER` RPCs are owned by `postgres`, use the fixed `pg_catalog` search path, avoid dynamic SQL, and are executable only by `service_role`. Existing lifecycle-table grants remain unchanged.

## Eligibility matrix

| Lifecycle state | Eligible condition |
| --- | --- |
| `cleanup_pending` | Immediately |
| `terminal_failure` | After a two-minute response-safety grace period |
| `expired` | Immediately |
| `initialized`, `uploaded`, `sanitized`, `retryable_failure` | `expires_at <= now()` |
| `processing`, `promoting` | Processing lease and session expiry have both passed by at least one minute |
| `completed` | Never |

Completed cleanup jobs, permanent failures, future `next_attempt_at` values, unexpired retry sessions, and active processing or promotion leases are excluded.

## Claim, completion, and failure

The claim RPC validates hard batch and lease bounds, materializes eligible jobs idempotently, recovers expired cleanup leases, and claims with `FOR UPDATE SKIP LOCKED`. It locks both the cleanup job and its current upload row, then repeats the complete lifecycle-eligibility predicate before assigning a lease. Stale materialization cannot make a currently active or completed upload claimable. The RPC increments the attempt atomically and returns only the upload ID, random lease token, two private paths, attempt number, and locked lifecycle category.

Completion and failure require the matching active lease token. A stale or mismatched worker cannot finalize a reclaimed job. Completion locks the current upload row and re-evaluates lifecycle eligibility after private deletion. It changes `cleanup_pending` to `completed` and clears `private_cleanup_pending`; terminal, expired, and other still-eligible expired states are preserved. If the lifecycle became active or otherwise temporarily ineligible, the job receives the constrained `lifecycle_changed` retry outcome without overwriting the upload. If it became completed, the cleanup job records a sanitized permanent outcome rather than remaining indefinitely claimable. Repeated finalization is non-mutating.

Failure accepts only the cleanup error enum. Invalid paths are permanent immediately. There are five total deletion attempts: failures after attempts one through four retry after 5 minutes, 30 minutes, 2 hours, and 12 hours. Failure on attempt five becomes permanent, clears `next_attempt_at`, and schedules no further retry.

Audit insertion is transactional with completion or failure. Actions are `media.cleanup.complete`, `media.cleanup.retry`, and `media.cleanup.permanent_failure`. Audit JSON contains only attempt number, lifecycle category, and sanitized error code; record identity uses the upload ledger ID. Paths, URLs, headers, credentials, and raw provider errors are never stored.

## Storage safety

The worker uses only the compile-time `project-media-private` bucket. Claimed source and sanitized paths must both match the existing lowercase UUID-v4 structure, and their session segment must equal `upload_id`. The worker deletes each exact claimed path separately, never reads `intended_public_path`, and contains no public-bucket deletion path.

A missing object is treated as already clean. If one of two deletions succeeded before a retryable error, the next attempt safely retries both exact private paths and converges. Malformed or mismatched paths produce permanent failure before any Storage deletion.

## Cron boundary

`GET /api/internal/project-media/cleanup` is dynamic and sends `Cache-Control: no-store`. It accepts no cleanup parameters and authenticates only `Authorization: Bearer <CRON_SECRET>` using a constant-time digest comparison. Administrator sessions are not an alternative.

Responses contain only aggregate counts (`claimed`, `succeeded`, `retried`, `permanentFailures`) or a generic error code. Missing, malformed, or incorrect authorization and missing `CRON_SECRET` all return the same sanitized 401. After successful authentication, unavailable Supabase or worker configuration returns 503. Internal failure returns 500.

The prepared Vercel schedule is `15 3 * * *`. Required server variables are `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and `CRON_SECRET`; values must be configured securely outside the repository.

## Deployment prerequisites

1. Review and apply only `202608070001_project_media_cleanup_jobs.sql` to the intended Supabase project.
2. Verify exact table, constraints, indexes, RLS, revocations, functions, ownership, and RPC grants in the live catalog.
3. Configure a strong `CRON_SECRET` in the intended Vercel environment without printing or committing it.
4. Deploy only after local and live non-destructive verification.
5. Invoke a controlled non-production cleanup fixture before enabling routine operation.

## Rollback and remaining risks

Before any real job exists, rollback can remove only the new RPCs, trigger, cleanup table, and cleanup enums in dependency order through a separately reviewed migration. Once jobs or audit rows exist, preserve the ledger and disable scheduling first; do not drop evidence.

Operational risks are transient Storage failures, lease expiry during a slow batch, and provider-specific missing-object responses. Bounded batches, expiring leases, exact-path validation, idempotent deletion, constrained retries, and aggregate-only responses limit these risks. No safe disposable PostgreSQL environment was used during this implementation; PostgreSQL parser/dry-run acceptance, live catalog verification, effective role behavior, Vercel secret configuration, deployment, and a controlled runtime test remain deferred. This phase did not apply the migration or perform live cleanup.
