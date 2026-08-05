# Project media upload lifecycle schema review

## Scope

Migration `202608040003_project_media_upload_sessions.sql` prepares the database
ledger for later project-image upload, sanitization, promotion, assignment, and
recovery work. It does not create an upload route, process an image, issue a
signed URL, change a Storage bucket or policy, assign media to a project, or
delete an object.

The accepted lifecycle limits are:

- Source and sanitized file size: at most 8,388,608 bytes.
- Decoded dimensions: at most 10,000 pixels on either edge.
- Decoded pixel count: at most 40,000,000 pixels.
- Verified source types: JPEG, PNG, WebP, or AVIF.
- Canonical sanitized output: WebP.
- Future WebP settings: quality 82 and effort 4.
- Private session lifetime: exactly 24 hours.
- Future public-asset retirement review period: 30 days.
- Remote URL imports and permanent public-object deletion: unsupported.

## Schema

### `public.project_media_uploads`

The table is a durable operation ledger. It stores server-generated identifiers,
reserved private paths, verified image metadata, a sanitized content hash, the
intended immutable public path, and the resulting media asset. It intentionally
does not store original filenames, signed URLs, upload tokens, client-selected
bucket names, public URLs, credentials, or raw upstream errors.

Both private paths are reserved when the session is initialized:

- Source: `pending/{session UUID}/{object UUID}.{jpg|png|webp|avif}`
- Sanitized: `pending/{session UUID}/{object UUID}.webp`

The session UUID in both paths must equal the table row ID. Reserving both paths
before Storage operations makes partial failures discoverable without accepting
a client-provided path.

The public path is derived only from the sanitized bytes:

`projects/{first two SHA-256 characters}/{SHA-256}.webp`

The exact columns are:

| Column | Type and rule |
| --- | --- |
| `id` | UUID primary key, generated with `gen_random_uuid()` |
| `requested_by` | Required UUID referencing `profiles.id` with `ON DELETE RESTRICT` |
| `idempotency_key` | Required text, 1-128 restricted characters |
| `status` | Required `project_media_upload_status`, default `initialized` |
| `private_source_path` | Required unique text |
| `private_sanitized_path` | Required unique text |
| `verified_source_mime_type` | Nullable text |
| `verified_source_byte_size` | Nullable bigint |
| `final_mime_type` | Nullable text; fixed to `image/webp` when present |
| `final_byte_size` | Nullable bigint |
| `width`, `height` | Nullable integers |
| `sanitized_sha256` | Nullable lowercase SHA-256 text |
| `intended_public_path` | Nullable unique text derived from SHA-256 |
| `media_asset_id` | Nullable UUID referencing `media_assets.id` with `ON DELETE RESTRICT` |
| `error_code` | Nullable `project_media_upload_error_code` |
| `processing_lease_expires_at` | Nullable timestamp with time zone |
| `expires_at` | Required timestamp with time zone, creation plus 24 hours |
| `created_at`, `updated_at` | Required timestamps with time zone |
| `completed_at` | Nullable timestamp with time zone |

### `public.media_assets.content_sha256`

The migration adds a nullable hash column for compatibility with existing media
rows. Non-null values must be lowercase 64-character hexadecimal SHA-256 values
and are unique. The migration does not update any media row.

## State-transition matrix

| Current state | Allowed next states | Required meaning |
| --- | --- | --- |
| `initialized` | `uploaded`, `retryable_failure`, `terminal_failure`, `expired` | Row and both private paths are reserved; no verified metadata exists. |
| `uploaded` | `processing`, `retryable_failure`, `terminal_failure`, `expired` | The client reports that the private source upload finished; this is not proof of MIME or content. |
| `processing` | `sanitized`, `retryable_failure`, `terminal_failure` | A server worker owns a non-expired processing lease and is verifying and re-encoding the source. |
| `sanitized` | `promoting`, `retryable_failure`, `terminal_failure`, `expired` | Source and final metadata are verified, private sanitized WebP exists, and the SHA-256 public path is fixed. |
| `promoting` | `completed`, `cleanup_pending`, `retryable_failure`, `terminal_failure` | A server worker owns a non-expired lease and is reconciling immutable public Storage with Postgres. `cleanup_pending` is valid only after the public media record is complete and private cleanup remains. |
| `completed` | `cleanup_pending` | Public object and `media_assets` row exist; private cleanup may still require review. |
| `retryable_failure` | `uploaded`, `processing`, `sanitized`, `promoting`, `terminal_failure`, `expired` | A sanitized error code records a recoverable failure. The retry must conditionally claim the row from its current state. |
| `terminal_failure` | none | Manual review only. No automatic retry or deletion. |
| `cleanup_pending` | `completed` | Publication succeeded, but one or more private objects still require reviewed cleanup. |
| `expired` | none | The 24-hour private session boundary passed before successful completion. |

The migration constrains the fields valid for each state. The future server
implementation must enforce this transition matrix with conditional updates
that include the expected current status. No broad state-transition RPC or
trigger is introduced in this preparation milestone.

Approved administrators are trusted operators with limited authenticated UPDATE
privileges. They can issue a direct Data API update that bypasses
application-level transition adjacency if the resulting row still satisfies all
database constraints. This milestone explicitly accepts that boundary. A
database transition trigger, narrow RPC, or other adjacency enforcement remains
deferred for separate review.

## Field consistency

- PostgreSQL accepts a `CHECK` result of either `TRUE` or `NULL`. The metadata
  constraints therefore use explicit `IS NULL` and `IS NOT NULL` predicates
  before nullable comparisons, membership tests, regexes, or arithmetic.
- Source MIME and size are either both explicitly absent or both explicitly
  present and valid. A row with only one verified source field is rejected.
- Final metadata cannot exist unless both verified source fields are explicitly
  present.
- Verified source MIME is restricted to the four approved image types.
- Source and final byte sizes are positive and no greater than 8 MiB.
- Final metadata is all-or-nothing: MIME, byte size, width, height, SHA-256, and
  intended public path must be either all absent or all explicitly present and
  valid.
- Final MIME is always `image/webp`.
- Width and height are positive and no greater than 10,000.
- Pixel count uses bigint multiplication and cannot exceed 40,000,000.
- Sanitized SHA-256 is lowercase hexadecimal.
- The public path must exactly contain that hash and its matching shard.
- A resulting media asset is permitted only in `completed` or
  `cleanup_pending`.
- Processing and promotion require a future lease expiry.
- Other states cannot retain a processing lease.
- Completion timestamps exist only for completed publication states and must be
  between `created_at` and `updated_at`.
- An expired row must have reached its stored expiration timestamp.

`cleanup_pending` means post-completion private-object cleanup only. It requires
the completed public asset relationship, verified source metadata, final WebP
metadata, SHA-256, intended public path, and completion timestamp. A public
object/database partial failure before media completion remains a retryable
promotion reconciliation case; it is not `cleanup_pending`.

## Idempotency

`(requested_by, idempotency_key)` is unique. A future initialization handler
must return the existing operation for the same approved administrator and
idempotency key instead of creating a second session. The idempotency key is an
opaque identifier with a restricted character set and must not contain a token,
filename, email address, URL, or other user content.

Private paths, intended public paths, media SHA-256 values, and public Storage
uploads are also unique. Future public uploads must use overwrite disabled.
When content already exists, the server must verify the existing bytes and
metadata before reusing the existing `media_assets` row. The unique non-null
`media_assets.content_sha256` and immutable public path prevent a second media
row for the same sanitized content.

## Processing leases

Only `processing` and `promoting` may hold
`processing_lease_expires_at`. A claim must be a conditional update from the
expected current state and set a future lease. Another worker cannot proceed
while that lease is valid.

An expired lease does not authorize another worker by itself. A future recovery
handler must re-authorize the approved administrator, inspect the durable state,
record `processing_lease_expired` where appropriate, and conditionally claim a
new lease.

Future route updates must use compare-and-set predicates:

- Initialization reuses the row matching `requested_by` and the exact
  `idempotency_key`.
- Processing claims require the expected source status, `expires_at > now()`,
  the observed `updated_at`, and no active lease.
- Lease renewal requires the exact observed lease value and an unexpired lease.
- Sanitization completion requires `status = 'processing'`, the exact observed
  lease, an unexpired lease, and the observed `updated_at`.
- Promotion claims require `status = 'sanitized'`, `expires_at > now()`, and
  the observed `updated_at`.
- Promotion completion requires `status = 'promoting'`, the exact observed
  lease, an unexpired lease, and the observed `updated_at`.
- Stale recovery requires the exact expired lease value and observed
  `updated_at`.
- Application routes must never transition from `terminal_failure` or
  `expired`.

Single-row transitions do not require an RPC. Media-row creation or reuse,
session completion, and audit insertion span multiple tables; the existing
ledger supports idempotent reconciliation. Whether those database steps require
a narrow transactional operation remains deferred.

## Failure and recovery behavior

Only the reviewed `project_media_upload_error_code` enum is stored. Raw Storage,
decoder, Postgres, HTTP, path, signed-token, and credential details must remain
out of the table, audit records, browser responses, and normal logs.

The exact status-to-error mapping is:

| Status category | Allowed error codes |
| --- | --- |
| `retryable_failure` | `storage_unavailable`, `upload_missing`, `sanitization_failed`, `promotion_failed`, `database_conflict`, `processing_lease_expired` |
| `terminal_failure` | `source_size_invalid`, `source_type_invalid`, `source_decode_failed`, `source_dimensions_invalid`, `source_pixel_limit_exceeded`, `integrity_mismatch` |
| `cleanup_pending` | `private_cleanup_pending` only |
| `expired` | `session_expired` only |
| All non-failure states | No error code |

Each failure or status-specific branch explicitly requires a non-null error code
before applying its exact mapping. Every non-failure branch explicitly requires
the error code to be null, preventing PostgreSQL's nullable comparisons from
allowing a missing required code.

Retryable and terminal failure rows may retain verified metadata needed for
diagnosis or reconciliation, but final metadata always requires verified source
metadata. Terminal failures cannot be retried automatically.

### Partial-failure scenarios

| Failure boundary | Durable result and recovery |
| --- | --- |
| Session insert succeeds but signed URL creation fails | Session remains traceable and moves to retryable failure or expires. No path is regenerated. |
| Private upload succeeds but the completion callback is lost | The reserved source path remains associated with the session. A later authorized inspection may resume it. |
| Decode or validation fails | Source remains private; record a terminal sanitized code. No public path is created. |
| Sanitized private upload succeeds but the state update fails | Both private paths were reserved at initialization, so reconciliation can inspect the expected sanitized path. |
| Public upload succeeds but media-row creation fails | The sanitized hash and intended public path remain in the ledger. Retry must verify the existing immutable object and then create or reuse the media row. |
| Media row exists but session completion fails | The unique hash and path allow retry to find the existing row and complete the session. |
| Publication completes but private cleanup fails | State becomes `cleanup_pending`; public delivery is not rolled back automatically. |
| Assignment fails after completion | The media remains a valid unassigned asset. Project assignment is a separate authorized operation. |

Storage and Postgres cannot form one distributed transaction. Consistency is
maintained through reserved paths, immutable hashes, unique constraints,
conditional state changes, idempotent recovery, and no-overwrite publication.

## Expiry and cleanup

Every session expires exactly 24 hours after creation. Expiry marks work for
review; it does not delete Storage objects. Initial cleanup must be a read-only
report followed by a separately approved administrator action.

Permanent public-object deletion remains disabled. A future public retirement
workflow must use a 30-day review period and must block deletion while either
`projects.cover_media_id` or `projects.thumbnail_media_id` references the media
asset. `project_media_uploads.media_asset_id` also uses `ON DELETE RESTRICT`, so
a completed upload ledger cannot silently lose its public media relationship.
Future retirement must preserve or explicitly migrate ledger history and
requires separate schema and implementation review.

## Audit requirements

Future operations must record approved administrator identity, upload ID,
resulting media ID, action, status transition, and request ID where available.
Audit data may include the sanitized content hash but must not include:

- Signed URLs or upload tokens.
- Original filenames.
- Private or public full URLs.
- Credentials, request headers, or environment values.
- Raw decoder, Storage, HTTP, or database errors.

Suggested action names are `media.upload.initialize`, `media.upload.sanitize`,
`media.upload.promote`, `media.upload.complete`, and
`media.upload.cleanup_pending`.

## RLS and grants

RLS is enabled on `project_media_uploads`.

- Anonymous users receive no grant or policy.
- Authenticated users receive SELECT plus narrow column-level INSERT and UPDATE
  privileges.
- Each allowed operation requires `private.is_approved_admin()`.
- Inserts require `requested_by = auth.uid()`.
- INSERT is limited to the requester, idempotency key, and two reserved private
  paths; lifecycle status and timestamps use database defaults.
- UPDATE excludes IDs, requester attribution, idempotency, reserved private
  paths, expiry, and creation timestamps. This keeps operation identity and
  reserved paths immutable while allowing another approved administrator to
  perform reviewed recovery.
- No DELETE privilege or policy is created.
- Existing default privileges would otherwise grant the service role access to
  a new public table, so this migration explicitly revokes lifecycle-table
  privileges from `service_role` and creates no service-role policy or grant.
  Static review therefore finds no intended direct `service_role` access
  through this migration. Effective access, including inherited privileges,
  ownership, `BYPASSRLS` behavior, and live role membership, must still be
  verified through the later live catalog review.
- Request-bound upload processing must use the approved administrator's
  authenticated server-session context. A future background recovery or cleanup
  worker requires a separately approved narrow mechanism.
- No service-role policy, broad RPC, sequence grant, schema grant, or change to
  existing project, media, audit, or Storage policies is introduced.

## Future upload-route prerequisites

Before route implementation:

1. Review and apply this migration separately.
2. Verify the new table, constraints, indexes, trigger, RLS, policies, and
   grants in the development catalog.
3. Reconfirm both approved buckets and seven Storage policies are unchanged.
4. Choose signed standard versus signed TUS transport.
5. Add Sharp as a direct server dependency only in the processing milestone.
6. Implement route-handler authorization using the existing approved-admin
   mechanism.
7. Keep bucket names, path creation, metadata verification, hashing, and
   publication status server-owned.
8. Add unit, malicious-fixture, concurrency, failure-injection, secret, and
   browser-bundle tests before handling non-test content.
9. Run a non-applying Supabase migration dry run, then inspect the live catalog
   for columns, constraints, indexes, trigger, RLS, policies, role membership,
   and effective grants.

## Rollback boundary

Before application, rollback is deletion of this uncommitted migration file.
After application, rollback requires a new reviewed forward migration. Because
the upload table would become an operational ledger, it must not be dropped
after use without explicit retention and recovery analysis.

The nullable `media_assets.content_sha256` addition is backward compatible.
Removing it after application would require verifying that no media workflow
depends on the column or its unique index.

Static repository validation uses an ordered normalized top-level statement
allowlist plus exact checks for the approved lifecycle constraints, grants,
revocations, triggers, and policies. It does not prove PostgreSQL parser
acceptance, live catalog definitions, inherited privileges or role membership,
live RLS or `BYPASSRLS`
behavior, or migration ordering in the target environment. It does not replace
the later non-applying dry run and live catalog review, which remain mandatory
before migration application.
