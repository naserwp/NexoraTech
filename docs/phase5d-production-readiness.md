# Phase 5D production readiness

Production remains out of scope for this phase. The controlled release requires a database backup or point-in-time recovery checkpoint, a clean migration history through `202608100002`, and explicit human approval.

## Pending production order

1. `202608080001_briefing_generation_runs.sql`
2. `202608100001_phase5b_briefing_experience_foundation.sql`
3. `202608100002_phase5c_content_presentation.sql`
4. `202608110001_phase5d_media_relationships.sql`
5. `202608110002_phase5d_media_reorder_function.sql`

Before applying, compare local and production migration history, confirm the production project identity, verify required server-only and public environment variables are present without printing them, and capture schema-only/catalog snapshots plus a recoverable database backup. Apply only through the established Supabase migration workflow. Stop on drift.

After applying, verify RLS, grants, policies, foreign keys, indexes, triggers, `private.is_approved_admin()`, row counts, draft leakage, public routes, feeds, sitemap and administrator mutations. Vercel should deploy only from the reviewed Git commit after database verification. Storage objects and bucket policy are not changed by this migration.

Rollback before commit is the transaction boundary. After release, prefer a reviewed forward-fix migration; do not repair history or drop referenced media. Relationship removal deletes only `content_media_items` rows. Physical media deletion stays disabled while any featured or gallery reference exists. Orphan candidates are reported but never deleted automatically.
