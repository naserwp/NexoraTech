begin;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values
  (
    'project-media-private',
    'project-media-private',
    false,
    8388608,
    array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif'
    ]::text[]
  ),
  (
    'project-media-public',
    'project-media-public',
    true,
    8388608,
    array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif'
    ]::text[]
  );

create policy "project_media_private_admin_select"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'project-media-private'
  and private.is_approved_admin()
);

create policy "project_media_private_admin_insert"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'project-media-private'
  and private.is_approved_admin()
  and name ~ '^pending/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp|avif)$'
);

create policy "project_media_private_admin_update"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'project-media-private'
  and private.is_approved_admin()
)
with check (
  bucket_id = 'project-media-private'
  and private.is_approved_admin()
  and name ~ '^pending/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp|avif)$'
);

create policy "project_media_private_admin_delete"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'project-media-private'
  and private.is_approved_admin()
);

create policy "project_media_public_admin_select"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'project-media-public'
  and private.is_approved_admin()
);

create policy "project_media_public_admin_insert"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'project-media-public'
  and private.is_approved_admin()
  and name ~ '^projects/[0-9a-f]{2}/[0-9a-f]{64}\.(jpg|png|webp|avif)$'
  and split_part(name, '/', 2) = left(split_part(name, '/', 3), 2)
);

create policy "project_media_public_admin_delete"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'project-media-public'
  and private.is_approved_admin()
);

commit;
