# Project media schema review

Phase 3E-C prepares the project-to-media relationships for review. The pending
migration must not be applied until its schema scope and the separate Storage
lifecycle design are approved.

## Rollback plan

```sql
begin;

drop index if exists public.projects_cover_media_idx;
drop index if exists public.projects_thumbnail_media_idx;

alter table public.projects
  drop constraint if exists projects_cover_media_id_fkey,
  drop constraint if exists projects_thumbnail_media_id_fkey,
  drop column if exists cover_media_id,
  drop column if exists thumbnail_media_id;

commit;
```

## Assignment validation

The following rules can be implemented using the existing administrator and
database structure after the relationship migration is approved:

- Re-authorize every assignment mutation with the existing approved
  administrator mechanism.
- Accept only allowlisted `coverMediaId` and `thumbnailMediaId` fields.
- Accept each submitted value only as a valid UUID or `null`.
- Load the referenced `media_assets` row on the server and reject a missing
  record.
- Require `visibility = 'public'`.
- Require `publication_status = 'published'`.
- Require an allowlisted image MIME type based on the stored database value.
- Ignore all client-submitted bucket, path, URL, MIME type, size, dimensions,
  uploader, and ownership metadata.
- Record only old and new media identifiers in the existing project audit
  entry.

The following rules remain deferred until Phase 3E-D defines and approves the
Storage lifecycle:

- Require the asset's bucket to be on an explicit approved-bucket allowlist.
- Verify that the corresponding Storage object exists.
- Verify anonymous accessibility through the approved public delivery
  workflow.
- Define bucket file-size and MIME restrictions.
- Define Storage object read and administrator mutation policies.
- Define how an object becomes publicly accessible only after publication.

No Storage-dependent assignment mutation should be enabled until every
deferred rule has an approved implementation.

## Type generation

The repository does not currently maintain generated Supabase database types or
provide a database-type generation command. No generated type file is prepared
by this milestone. When an approved generation workflow exists, the generated
`projects` definitions must include nullable `cover_media_id` and
`thumbnail_media_id` fields for row, insert, and update shapes, plus both named
relationships to `media_assets.id`.
