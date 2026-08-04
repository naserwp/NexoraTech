# Project media Storage review

Phase 3E-F prepares the two approved project-media buckets and their
`storage.objects` policies for review. The migration must not be applied until
the complete SQL and the limitations below receive explicit approval.

## Bucket configuration

| Bucket ID | Access model | File-size limit | Allowed MIME types |
| --- | --- | ---: | --- |
| `project-media-private` | Private | 8 MiB (`8388608` bytes) | `image/jpeg`, `image/png`, `image/webp`, `image/avif` |
| `project-media-public` | Public | 8 MiB (`8388608` bytes) | `image/jpeg`, `image/png`, `image/webp`, `image/avif` |

The migration uses plain inserts instead of conflict handling. If either exact
bucket ID already exists, the transaction fails closed instead of accepting or
overwriting an unknown configuration.

SVG, GIF, and every MIME type outside the four-entry allowlist are prohibited
by both bucket configurations.

## Object path conventions

Private staging paths must use:

```text
pending/{pending-record-uuid}/{server-generated-object-uuid}.{extension}
```

Both identifiers must be lowercase RFC 4122 version 4 UUIDs. The extension must
be one of `jpg`, `png`, `webp`, or `avif`.

Public delivery paths must use:

```text
projects/{first-two-sha256-characters}/{sha256}.{extension}
```

The digest and shard must be lowercase hexadecimal, and the shard must equal
the first two characters of the full 64-character SHA-256 digest. Public object
rows have no update policy, so a published object cannot be overwritten in
place. Replacement must create a new content-addressed path.

These policy checks validate only path shape. They cannot prove that a path's
digest matches the stored bytes or that the declared MIME type matches decoded
content. The future server-side upload and promotion workflow must generate the
paths, re-encode the image, remove EXIF/GPS metadata, inspect the stored object,
and verify the actual digest and media type. No browser-submitted path or
metadata may be treated as authoritative.

## Policy behavior

Seven policies are prepared on `storage.objects`:

1. Private select allows only authenticated approved administrators to inspect
   private staging objects.
2. Private insert allows only authenticated approved administrators and
   enforces the private staging path shape.
3. Private update requires an approved administrator for both the existing and
   resulting row and prevents moving the row outside the private bucket or path
   convention.
4. Private delete allows only authenticated approved administrators.
5. Public select allows only authenticated approved administrators to list and
   inspect public object rows.
6. Public insert allows only authenticated approved administrators and
   enforces the content-addressed public path shape.
7. Public delete allows only authenticated approved administrators. No public
   update policy exists, which prevents overwriting immutable delivery rows.

There is deliberately no anonymous `storage.objects` select policy. A public
Supabase bucket serves a known public object URL without requiring an RLS
policy; omitting anonymous table select prevents anonymous bucket listing and
metadata queries. Public delivery remains read-only for anonymous users.

## Access matrix

| Operation | Anonymous | Authenticated non-admin | Approved administrator |
| --- | --- | --- | --- |
| Retrieve known private object | Denied | Denied | Allowed |
| List private object rows | Denied | Denied | Allowed |
| Insert/update/delete private object | Denied | Denied | Allowed |
| Retrieve known public object URL | Allowed | Allowed | Allowed |
| List public object rows | Denied | Denied | Allowed |
| Insert public object | Denied | Denied | Allowed |
| Update/overwrite public object | Denied | Denied | Denied |
| Delete public object | Denied | Denied | Allowed |

The `service_role` remains an infrastructure trust boundary because Supabase
service credentials bypass RLS. It must remain server-only and is outside the
browser access matrix.

## Administrator authorization

Every authenticated policy calls the existing
`private.is_approved_admin()` function. It is stable, `SECURITY DEFINER`, owned
by `postgres`, checks `auth.uid()` against an approved administrator profile,
revokes execution from `PUBLIC`, and grants schema usage and function execution
to `authenticated`.

No new grant, function, trigger, RPC, or administrator mechanism is introduced.

## Lifecycle boundaries

This migration configures buckets and coarse Storage authorization only. It
does not make browser-supplied paths, MIME types, file sizes, ownership, or
metadata trustworthy.

The following remain mandatory future server responsibilities:

- Re-authorize the administrator for every operation.
- Create a traceable pending media or upload-session record before private
  upload initialization.
- Generate both private and public paths server-side.
- Validate decoded image type and dimensions.
- Enforce the 8 MiB limit independently before and after processing.
- Re-encode images and remove EXIF/GPS metadata.
- Compute and verify the SHA-256 digest before public promotion.
- Verify the stored bucket, path, size, MIME type, and object existence.
- Prevent deletion while a media record is referenced by a project.
- Record upload, promotion, replacement, retirement, and deletion audit events.
- Keep replaced and orphaned objects in the approved 30-day review workflow.

No upload, promotion, assignment, deletion, UI, rendering, or cleanup workflow
is enabled by this preparation.

## Rollback plan

Rollback is valid only before any object has been uploaded. Confirm both
approved buckets are empty before running it. The Storage schema prevents
deleting a non-empty bucket; because this SQL is transactional, such a failure
also restores the dropped policies.

```sql
begin;

drop policy if exists "project_media_private_admin_select"
  on storage.objects;
drop policy if exists "project_media_private_admin_insert"
  on storage.objects;
drop policy if exists "project_media_private_admin_update"
  on storage.objects;
drop policy if exists "project_media_private_admin_delete"
  on storage.objects;
drop policy if exists "project_media_public_admin_select"
  on storage.objects;
drop policy if exists "project_media_public_admin_insert"
  on storage.objects;
drop policy if exists "project_media_public_admin_delete"
  on storage.objects;

delete from storage.buckets
where id in ('project-media-private', 'project-media-public');

commit;
```

After the migration has entered remote history, rollback should be prepared as
a separately reviewed forward migration. Do not edit the applied migration or
use migration repair.

## Post-application verification

After a separately approved application, verify:

- Exactly two buckets exist with the approved IDs and settings.
- Both have an 8 MiB limit and the exact four-entry MIME allowlist.
- The private bucket has `public = false`.
- The delivery bucket has `public = true`.
- Exactly the seven named policies exist with the reviewed roles, commands,
  bucket checks, administrator checks, and path checks.
- No public-update policy exists.
- Existing project and media RLS policies remain unchanged.
- No object or application data was created.

Storage API behavior must then be tested with disposable objects only in a
separately approved milestone. This preparation does not upload test objects.
