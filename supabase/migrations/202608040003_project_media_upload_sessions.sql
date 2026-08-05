begin;

create type public.project_media_upload_status as enum (
  'initialized',
  'uploaded',
  'processing',
  'sanitized',
  'promoting',
  'completed',
  'retryable_failure',
  'terminal_failure',
  'cleanup_pending',
  'expired'
);

create type public.project_media_upload_error_code as enum (
  'storage_unavailable',
  'upload_missing',
  'source_size_invalid',
  'source_type_invalid',
  'source_decode_failed',
  'source_dimensions_invalid',
  'source_pixel_limit_exceeded',
  'sanitization_failed',
  'promotion_failed',
  'integrity_mismatch',
  'database_conflict',
  'processing_lease_expired',
  'private_cleanup_pending',
  'session_expired'
);

alter table public.media_assets
  add column content_sha256 text;

alter table public.media_assets
  add constraint media_assets_content_sha256_format
    check (
      content_sha256 is null
      or content_sha256 ~ '^[0-9a-f]{64}$'
    );

create unique index media_assets_content_sha256_unique
  on public.media_assets (content_sha256)
  where content_sha256 is not null;

create table public.project_media_uploads (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null
    references public.profiles(id)
    on delete restrict,
  idempotency_key text not null
    check (
      char_length(idempotency_key) between 1 and 128
      and idempotency_key ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$'
    ),
  status public.project_media_upload_status not null default 'initialized',
  private_source_path text not null,
  private_sanitized_path text not null,
  verified_source_mime_type text,
  verified_source_byte_size bigint,
  final_mime_type text,
  final_byte_size bigint,
  width integer,
  height integer,
  sanitized_sha256 text,
  intended_public_path text,
  media_asset_id uuid
    references public.media_assets(id)
    on delete restrict,
  error_code public.project_media_upload_error_code,
  processing_lease_expires_at timestamptz,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,

  constraint project_media_uploads_request_idempotency_unique
    unique (requested_by, idempotency_key),
  constraint project_media_uploads_private_source_path_unique
    unique (private_source_path),
  constraint project_media_uploads_private_sanitized_path_unique
    unique (private_sanitized_path),
  constraint project_media_uploads_intended_public_path_unique
    unique (intended_public_path),

  constraint project_media_uploads_private_source_path_format check (
    private_source_path ~
      '^pending/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp|avif)$'
    and split_part(private_source_path, '/', 2) = id::text
  ),
  constraint project_media_uploads_private_sanitized_path_format check (
    private_sanitized_path ~
      '^pending/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$'
    and split_part(private_sanitized_path, '/', 2) = id::text
    and private_sanitized_path <> private_source_path
  ),
  constraint project_media_uploads_source_metadata_consistent check (
    (
      verified_source_mime_type is null
      and verified_source_byte_size is null
    )
    or
    (
      verified_source_mime_type is not null
      and verified_source_byte_size is not null
      and verified_source_mime_type in (
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/avif'
      )
      and verified_source_byte_size between 1 and 8388608
    )
  ),
  constraint project_media_uploads_final_metadata_consistent check (
    (
      final_mime_type is null
      and final_byte_size is null
      and width is null
      and height is null
      and sanitized_sha256 is null
      and intended_public_path is null
    )
    or
    (
      final_mime_type is not null
      and final_byte_size is not null
      and width is not null
      and height is not null
      and sanitized_sha256 is not null
      and intended_public_path is not null
      and final_mime_type = 'image/webp'
      and final_byte_size between 1 and 8388608
      and width between 1 and 10000
      and height between 1 and 10000
      and (width::bigint * height::bigint) <= 40000000
      and sanitized_sha256 ~ '^[0-9a-f]{64}$'
      and intended_public_path =
        'projects/'
        || left(sanitized_sha256, 2)
        || '/'
        || sanitized_sha256
        || '.webp'
    )
  ),
  constraint project_media_uploads_final_requires_source check (
    (
      final_mime_type is null
      and final_byte_size is null
      and width is null
      and height is null
      and sanitized_sha256 is null
      and intended_public_path is null
    )
    or (
      verified_source_mime_type is not null
      and verified_source_byte_size is not null
    )
  ),
  constraint project_media_uploads_state_fields_consistent check (
    case status
      when 'initialized' then
        verified_source_mime_type is null
        and verified_source_byte_size is null
        and final_mime_type is null
        and media_asset_id is null
      when 'uploaded' then
        final_mime_type is null
        and media_asset_id is null
      when 'processing' then
        final_mime_type is null
        and media_asset_id is null
      when 'sanitized' then
        verified_source_mime_type is not null
        and final_mime_type is not null
        and media_asset_id is null
      when 'promoting' then
        verified_source_mime_type is not null
        and final_mime_type is not null
        and media_asset_id is null
      when 'completed' then
        verified_source_mime_type is not null
        and final_mime_type is not null
        and media_asset_id is not null
      when 'retryable_failure' then
        media_asset_id is null
      when 'terminal_failure' then
        media_asset_id is null
      when 'cleanup_pending' then
        verified_source_mime_type is not null
        and final_mime_type is not null
        and media_asset_id is not null
      when 'expired' then
        media_asset_id is null
      else false
    end
  ),
  constraint project_media_uploads_error_code_compatible check (
    case status
      when 'retryable_failure' then
        error_code is not null
        and error_code in (
          'storage_unavailable',
          'upload_missing',
          'sanitization_failed',
          'promotion_failed',
          'database_conflict',
          'processing_lease_expired'
        )
      when 'terminal_failure' then
        error_code is not null
        and error_code in (
          'source_size_invalid',
          'source_type_invalid',
          'source_decode_failed',
          'source_dimensions_invalid',
          'source_pixel_limit_exceeded',
          'integrity_mismatch'
        )
      when 'cleanup_pending' then
        error_code is not null
        and error_code = 'private_cleanup_pending'
      when 'expired' then
        error_code is not null
        and error_code = 'session_expired'
      else
        error_code is null
    end
  ),
  constraint project_media_uploads_processing_lease_consistent check (
    (
      status in ('processing', 'promoting')
      and processing_lease_expires_at is not null
      and processing_lease_expires_at > updated_at
    )
    or
    (
      status not in ('processing', 'promoting')
      and processing_lease_expires_at is null
    )
  ),
  constraint project_media_uploads_expiry_consistent check (
    expires_at = created_at + interval '24 hours'
    and (
      status <> 'expired'
      or expires_at <= updated_at
    )
  ),
  constraint project_media_uploads_completion_consistent check (
    (
      status in ('completed', 'cleanup_pending')
      and completed_at is not null
      and completed_at >= created_at
      and completed_at <= updated_at
    )
    or
    (
      status not in ('completed', 'cleanup_pending')
      and completed_at is null
    )
  )
);

create index project_media_uploads_status_expiry_idx
  on public.project_media_uploads (status, expires_at);

create index project_media_uploads_processing_lease_idx
  on public.project_media_uploads (processing_lease_expires_at)
  where processing_lease_expires_at is not null;

create index project_media_uploads_media_asset_idx
  on public.project_media_uploads (media_asset_id)
  where media_asset_id is not null;

create trigger project_media_uploads_updated_at
before update on public.project_media_uploads
for each row execute function private.set_updated_at();

alter table public.project_media_uploads enable row level security;

create policy "project_media_uploads_admin_select"
on public.project_media_uploads
for select
to authenticated
using (private.is_approved_admin());

create policy "project_media_uploads_admin_insert"
on public.project_media_uploads
for insert
to authenticated
with check (
  private.is_approved_admin()
  and requested_by = auth.uid()
);

create policy "project_media_uploads_admin_update"
on public.project_media_uploads
for update
to authenticated
using (private.is_approved_admin())
with check (private.is_approved_admin());

revoke all on public.project_media_uploads from anon, authenticated, service_role;
grant select on public.project_media_uploads to authenticated;
grant insert (
  requested_by,
  idempotency_key,
  private_source_path,
  private_sanitized_path
) on public.project_media_uploads to authenticated;
grant update (
  status,
  verified_source_mime_type,
  verified_source_byte_size,
  final_mime_type,
  final_byte_size,
  width,
  height,
  sanitized_sha256,
  intended_public_path,
  media_asset_id,
  error_code,
  processing_lease_expires_at,
  completed_at
) on public.project_media_uploads to authenticated;

commit;
