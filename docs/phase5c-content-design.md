# Phase 5C content presentation design

Phase 5C reuses the existing publication enum, approved-administrator gate, audit log, `media_assets` catalogue, immutable project-media Storage workflow, and public RLS policies.

- Projects retain their existing factual structured content and gain optional canonical/social metadata, ordering and featured state.
- Articles use one RLS-protected table with plain-text structured sections, allowlisted topics, approved public author identity and optional existing media.
- Media metadata is extended with caption and attribution. Existing immutable upload remains available from project editing; generic replacement and deletion remain disabled until reference-safe lifecycle contracts exist.
- Public queries explicitly require published records whose publication time is not in the future. Draft preview stays inside protected Admin routes.
- Publishing is an explicit approved-admin mutation with confirmation and audit logging. No scheduler or automatic publisher exists.
- SEO output uses stored factual fields with safe fallbacks. Structured data is JSON serialized with `<` escaped. Sitemaps include only published database content plus approved local fallbacks.
- Rich content is intentionally plain text in this milestone, preventing script or markup injection.

Rollback boundary: the migration adds nullable metadata, one new table, indexes, trigger, RLS policies and grants; it does not alter existing rows or Storage objects.
