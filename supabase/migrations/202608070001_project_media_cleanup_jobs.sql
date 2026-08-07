begin;

create type public.project_media_cleanup_state as enum (
  'queued',
  'leased',
  'retryable_failure',
  'completed',
  'permanent_failure'
);

create type public.project_media_cleanup_error_code as enum (
  'storage_unavailable',
  'private_delete_failed',
  'invalid_private_path',
  'cleanup_lease_expired',
  'lifecycle_changed'
);

create table public.project_media_cleanup_jobs (
  upload_id uuid primary key
    references public.project_media_uploads(id)
    on delete restrict,
  state public.project_media_cleanup_state not null default 'queued',
  attempt_count integer not null default 0
    check (attempt_count between 0 and 5),
  lease_token uuid,
  lease_expires_at timestamptz,
  next_attempt_at timestamptz default now(),
  last_error_code public.project_media_cleanup_error_code,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,

  constraint project_media_cleanup_jobs_timestamps_consistent check (
    updated_at >= created_at
    and (
      next_attempt_at is null
      or next_attempt_at >= created_at
    )
    and (
      completed_at is null
      or (
        completed_at >= created_at
        and completed_at <= updated_at
      )
    )
  ),
  constraint project_media_cleanup_jobs_lease_consistent check (
    (
      state = 'leased'
      and lease_token is not null
      and lease_expires_at is not null
      and lease_expires_at > updated_at
    )
    or
    (
      state <> 'leased'
      and lease_token is null
      and lease_expires_at is null
    )
  ),
  constraint project_media_cleanup_jobs_completion_consistent check (
    (
      state = 'completed'
      and completed_at is not null
      and last_error_code is null
    )
    or
    (
      state <> 'completed'
      and completed_at is null
    )
  ),
  constraint project_media_cleanup_jobs_error_consistent check (
    (
      state in ('retryable_failure', 'permanent_failure')
      and last_error_code is not null
    )
    or
    (
      state in ('queued', 'leased', 'completed')
      and last_error_code is null
    )
  ),
  constraint project_media_cleanup_jobs_attempt_consistent check (
    (state = 'queued' and attempt_count = 0)
    or (state <> 'queued' and attempt_count between 1 and 5)
  ),
  constraint project_media_cleanup_jobs_schedule_consistent check (
    (
      state in ('completed', 'permanent_failure')
      and next_attempt_at is null
    )
    or
    (
      state in ('queued', 'leased', 'retryable_failure')
      and next_attempt_at is not null
    )
  )
);

create index project_media_cleanup_jobs_claim_idx
  on public.project_media_cleanup_jobs (state, next_attempt_at, created_at)
  where state in ('queued', 'retryable_failure');

create index project_media_cleanup_jobs_expired_lease_idx
  on public.project_media_cleanup_jobs (lease_expires_at)
  where state = 'leased';

create index project_media_cleanup_jobs_active_token_idx
  on public.project_media_cleanup_jobs (lease_token)
  where state = 'leased';

create trigger project_media_cleanup_jobs_updated_at
before update on public.project_media_cleanup_jobs
for each row execute function private.set_updated_at();

alter table public.project_media_cleanup_jobs enable row level security;

revoke all on public.project_media_cleanup_jobs
  from public, anon, authenticated, service_role;

create or replace function public.claim_project_media_cleanup_jobs(
  p_batch_size integer default 10,
  p_lease_seconds integer default 120
)
returns table (
  upload_id uuid,
  lease_token uuid,
  private_source_path text,
  private_sanitized_path text,
  attempt_number integer,
  lifecycle_category text
)
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if p_batch_size is null or p_batch_size < 1 or p_batch_size > 25 then
    raise exception 'cleanup batch size is outside the allowed range'
      using errcode = '22023';
  end if;

  if p_lease_seconds is null or p_lease_seconds < 30 or p_lease_seconds > 300 then
    raise exception 'cleanup lease is outside the allowed range'
      using errcode = '22023';
  end if;

  with recovered as (
    update public.project_media_cleanup_jobs as cleanup_job
    set
      state = case
        when cleanup_job.attempt_count >= 5
          then 'permanent_failure'::public.project_media_cleanup_state
        else 'retryable_failure'::public.project_media_cleanup_state
      end,
      lease_token = null,
      lease_expires_at = null,
      next_attempt_at = case
        when cleanup_job.attempt_count >= 5 then null
        else clock_timestamp()
      end,
      last_error_code =
        'cleanup_lease_expired'::public.project_media_cleanup_error_code
    where cleanup_job.state = 'leased'
      and cleanup_job.lease_expires_at <= clock_timestamp()
    returning
      cleanup_job.upload_id,
      cleanup_job.attempt_count,
      cleanup_job.state
  )
  insert into public.audit_logs (
    actor_id,
    action,
    table_name,
    record_id,
    old_data,
    new_data,
    request_id
  )
  select
    null,
    case recovered.state
      when 'permanent_failure'
        then 'media.cleanup.permanent_failure'
      else 'media.cleanup.retry'
    end,
    'project_media_uploads',
    recovered.upload_id,
    null,
    jsonb_build_object(
      'attempt_number', recovered.attempt_count,
      'lifecycle_category', upload.status::text,
      'error_code', 'cleanup_lease_expired'
    ),
    null
  from recovered
  join public.project_media_uploads as upload
    on upload.id = recovered.upload_id;

  insert into public.project_media_cleanup_jobs (upload_id)
  select upload.id
  from public.project_media_uploads as upload
  where
    upload.status = 'cleanup_pending'
    or (
      upload.status = 'terminal_failure'
      and upload.updated_at <= clock_timestamp() - interval '2 minutes'
    )
    or upload.status = 'expired'
    or (
      upload.status in (
        'initialized',
        'uploaded',
        'sanitized',
        'retryable_failure'
      )
      and upload.expires_at <= clock_timestamp()
    )
    or (
      upload.status in ('processing', 'promoting')
      and upload.processing_lease_expires_at
        <= clock_timestamp() - interval '1 minute'
      and upload.expires_at <= clock_timestamp() - interval '1 minute'
    )
  on conflict on constraint project_media_cleanup_jobs_pkey do nothing;

  return query
  with candidates as (
    select
      cleanup_job.upload_id,
      upload.status::text as lifecycle_category
    from public.project_media_cleanup_jobs as cleanup_job
    join public.project_media_uploads as upload
      on upload.id = cleanup_job.upload_id
    where cleanup_job.state in ('queued', 'retryable_failure')
      and cleanup_job.next_attempt_at <= clock_timestamp()
      and cleanup_job.attempt_count < 5
      and (
        upload.status = 'cleanup_pending'
        or (
          upload.status = 'terminal_failure'
          and upload.updated_at <= clock_timestamp() - interval '2 minutes'
        )
        or upload.status = 'expired'
        or (
          upload.status in (
            'initialized',
            'uploaded',
            'sanitized',
            'retryable_failure'
          )
          and upload.expires_at <= clock_timestamp()
        )
        or (
          upload.status in ('processing', 'promoting')
          and upload.processing_lease_expires_at
            <= clock_timestamp() - interval '1 minute'
          and upload.expires_at <= clock_timestamp() - interval '1 minute'
        )
      )
    order by cleanup_job.next_attempt_at, cleanup_job.created_at
    for update of cleanup_job, upload skip locked
    limit p_batch_size
  ),
  claimed as (
    update public.project_media_cleanup_jobs as cleanup_job
    set
      state = 'leased',
      attempt_count = cleanup_job.attempt_count + 1,
      lease_token = gen_random_uuid(),
      lease_expires_at =
        clock_timestamp() + make_interval(secs => p_lease_seconds),
      next_attempt_at = clock_timestamp(),
      last_error_code = null
    from candidates
    where cleanup_job.upload_id = candidates.upload_id
    returning
      cleanup_job.upload_id,
      cleanup_job.lease_token,
      cleanup_job.attempt_count,
      candidates.lifecycle_category
  )
  select
    claimed.upload_id,
    claimed.lease_token,
    upload.private_source_path,
    upload.private_sanitized_path,
    claimed.attempt_count,
    claimed.lifecycle_category
  from claimed
  join public.project_media_uploads as upload
    on upload.id = claimed.upload_id;
end;
$$;

create or replace function public.complete_project_media_cleanup(
  p_upload_id uuid,
  p_lease_token uuid
)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  claimed_job public.project_media_cleanup_jobs%rowtype;
  lifecycle_status text;
  lifecycle_is_eligible boolean;
  failure_state public.project_media_cleanup_state;
  retry_delay interval;
begin
  select cleanup_job.*
  into claimed_job
  from public.project_media_cleanup_jobs as cleanup_job
  where cleanup_job.upload_id = p_upload_id
    and cleanup_job.state = 'leased'
    and cleanup_job.lease_token = p_lease_token
    and cleanup_job.lease_expires_at > clock_timestamp()
  for update;

  if not found then
    return null;
  end if;

  select upload.status::text
  into lifecycle_status
  from public.project_media_uploads as upload
  where upload.id = p_upload_id
  for update;

  if lifecycle_status is null then
    return null;
  end if;

  lifecycle_is_eligible := case
    when lifecycle_status = 'cleanup_pending' then true
    when lifecycle_status = 'terminal_failure' then
      exists (
        select 1
        from public.project_media_uploads as upload
        where upload.id = p_upload_id
          and upload.updated_at <= clock_timestamp() - interval '2 minutes'
      )
    when lifecycle_status = 'expired' then true
    when lifecycle_status in (
      'initialized',
      'uploaded',
      'sanitized',
      'retryable_failure'
    ) then
      exists (
        select 1
        from public.project_media_uploads as upload
        where upload.id = p_upload_id
          and upload.expires_at <= clock_timestamp()
      )
    when lifecycle_status in ('processing', 'promoting') then
      exists (
        select 1
        from public.project_media_uploads as upload
        where upload.id = p_upload_id
          and upload.processing_lease_expires_at
            <= clock_timestamp() - interval '1 minute'
          and upload.expires_at <= clock_timestamp() - interval '1 minute'
      )
    else false
  end;

  if not lifecycle_is_eligible then
    failure_state := case
      when lifecycle_status = 'completed'
        or claimed_job.attempt_count >= 5
        then 'permanent_failure'::public.project_media_cleanup_state
      else 'retryable_failure'::public.project_media_cleanup_state
    end;
    retry_delay := case claimed_job.attempt_count
      when 1 then interval '5 minutes'
      when 2 then interval '30 minutes'
      when 3 then interval '2 hours'
      else interval '12 hours'
    end;

    update public.project_media_cleanup_jobs
    set
      state = failure_state,
      lease_token = null,
      lease_expires_at = null,
      next_attempt_at = case
        when failure_state = 'retryable_failure'
          then clock_timestamp() + retry_delay
        else null
      end,
      last_error_code =
        'lifecycle_changed'::public.project_media_cleanup_error_code
    where upload_id = p_upload_id;

    insert into public.audit_logs (
      actor_id,
      action,
      table_name,
      record_id,
      old_data,
      new_data,
      request_id
    )
    values (
      null,
      case failure_state
        when 'permanent_failure'
          then 'media.cleanup.permanent_failure'
        else 'media.cleanup.retry'
      end,
      'project_media_uploads',
      p_upload_id,
      null,
      jsonb_build_object(
        'attempt_number', claimed_job.attempt_count,
        'lifecycle_category', lifecycle_status,
        'error_code', 'lifecycle_changed'
      ),
      null
    );

    return failure_state::text;
  end if;

  update public.project_media_cleanup_jobs
  set
    state = 'completed',
    lease_token = null,
    lease_expires_at = null,
    next_attempt_at = null,
    completed_at = now(),
    last_error_code = null
  where upload_id = p_upload_id;

  if lifecycle_status = 'cleanup_pending' then
    update public.project_media_uploads
    set
      status = 'completed',
      error_code = null
    where id = p_upload_id
      and status = 'cleanup_pending';
  end if;

  insert into public.audit_logs (
    actor_id,
    action,
    table_name,
    record_id,
    old_data,
    new_data,
    request_id
  )
  values (
    null,
    'media.cleanup.complete',
    'project_media_uploads',
    p_upload_id,
    null,
    jsonb_build_object(
      'attempt_number', claimed_job.attempt_count,
      'lifecycle_category', lifecycle_status
    ),
    null
  );

  return 'completed';
end;
$$;

create or replace function public.fail_project_media_cleanup(
  p_upload_id uuid,
  p_lease_token uuid,
  p_error_code public.project_media_cleanup_error_code
)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  claimed_job public.project_media_cleanup_jobs%rowtype;
  lifecycle_status text;
  next_state public.project_media_cleanup_state;
  retry_delay interval;
begin
  if p_error_code is null then
    raise exception 'cleanup error code is required'
      using errcode = '22023';
  end if;

  select cleanup_job.*
  into claimed_job
  from public.project_media_cleanup_jobs as cleanup_job
  where cleanup_job.upload_id = p_upload_id
    and cleanup_job.state = 'leased'
    and cleanup_job.lease_token = p_lease_token
    and cleanup_job.lease_expires_at > clock_timestamp()
  for update;

  if not found then
    return null;
  end if;

  select upload.status::text
  into lifecycle_status
  from public.project_media_uploads as upload
  where upload.id = p_upload_id;

  next_state := case
    when p_error_code = 'invalid_private_path'
      or claimed_job.attempt_count >= 5
      then 'permanent_failure'::public.project_media_cleanup_state
    else 'retryable_failure'::public.project_media_cleanup_state
  end;

  retry_delay := case claimed_job.attempt_count
    when 1 then interval '5 minutes'
    when 2 then interval '30 minutes'
    when 3 then interval '2 hours'
    else interval '12 hours'
  end;

  update public.project_media_cleanup_jobs
  set
    state = next_state,
    lease_token = null,
    lease_expires_at = null,
    next_attempt_at = case
      when next_state = 'retryable_failure'
        then clock_timestamp() + retry_delay
      else null
    end,
    last_error_code = p_error_code
  where upload_id = p_upload_id;

  insert into public.audit_logs (
    actor_id,
    action,
    table_name,
    record_id,
    old_data,
    new_data,
    request_id
  )
  values (
    null,
    case next_state
      when 'permanent_failure'
        then 'media.cleanup.permanent_failure'
      else 'media.cleanup.retry'
    end,
    'project_media_uploads',
    p_upload_id,
    null,
    jsonb_build_object(
      'attempt_number', claimed_job.attempt_count,
      'lifecycle_category', lifecycle_status,
      'error_code', p_error_code::text
    ),
    null
  );

  return next_state::text;
end;
$$;

alter function public.claim_project_media_cleanup_jobs(integer, integer)
  owner to postgres;
alter function public.complete_project_media_cleanup(uuid, uuid)
  owner to postgres;
alter function public.fail_project_media_cleanup(
  uuid,
  uuid,
  public.project_media_cleanup_error_code
) owner to postgres;

revoke all on function public.claim_project_media_cleanup_jobs(integer, integer)
  from public, anon, authenticated;
revoke all on function public.complete_project_media_cleanup(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.fail_project_media_cleanup(
  uuid,
  uuid,
  public.project_media_cleanup_error_code
) from public, anon, authenticated;

grant execute on function public.claim_project_media_cleanup_jobs(integer, integer)
  to service_role;
grant execute on function public.complete_project_media_cleanup(uuid, uuid)
  to service_role;
grant execute on function public.fail_project_media_cleanup(
  uuid,
  uuid,
  public.project_media_cleanup_error_code
) to service_role;

commit;
