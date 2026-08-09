begin;

create table public.briefing_generation_runs (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null references public.profiles(id) on delete restrict,
  idempotency_key uuid not null,
  briefing_date date not null,
  status text not null default 'running',
  prompt_version text not null,
  output_schema_version text not null,
  primary_model text not null,
  fallback_model text,
  selected_model text,
  attempt_count smallint not null default 0,
  fallback_used boolean not null default false,
  prompt_tokens bigint,
  completion_tokens bigint,
  total_tokens bigint,
  provider_reported_cost_usd numeric(15,8),
  failure_code text,
  briefing_id uuid unique references public.briefings(id) on delete restrict,
  source_packet_sha256 text not null,
  source_count smallint not null,
  source_character_count integer not null,
  created_at timestamptz not null default now(),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint briefing_generation_owner_idempotency_unique
    unique (requested_by, idempotency_key),
  constraint briefing_generation_status_check
    check (status in ('running', 'completed', 'failed', 'abandoned')),
  constraint briefing_generation_versions_check check (
    char_length(prompt_version) between 1 and 40
    and prompt_version ~ '^[a-z0-9][a-z0-9._-]*$'
    and char_length(output_schema_version) between 1 and 40
    and output_schema_version ~ '^[a-z0-9][a-z0-9._-]*$'
  ),
  constraint briefing_generation_models_check check (
    char_length(primary_model) between 1 and 200
    and primary_model ~ '^[A-Za-z0-9][A-Za-z0-9._:/-]*$'
    and (
      fallback_model is null
      or (
        char_length(fallback_model) between 1 and 200
        and fallback_model ~ '^[A-Za-z0-9][A-Za-z0-9._:/-]*$'
        and fallback_model <> primary_model
      )
    )
    and (
      selected_model is null
      or selected_model = primary_model
      or (fallback_model is not null and selected_model = fallback_model)
    )
  ),
  constraint briefing_generation_attempts_check check (
    attempt_count between 0 and 2
    and fallback_used = (attempt_count = 2)
    and (attempt_count <> 2 or fallback_model is not null)
  ),
  constraint briefing_generation_usage_check check (
    (prompt_tokens is null or prompt_tokens >= 0)
    and (completion_tokens is null or completion_tokens >= 0)
    and (total_tokens is null or total_tokens >= 0)
    and (
      provider_reported_cost_usd is null
      or provider_reported_cost_usd between 0 and 1000000
    )
  ),
  constraint briefing_generation_failure_code_check check (
    failure_code is null
    or failure_code in (
      'authentication_failed', 'request_rejected', 'rate_limited',
      'provider_unavailable', 'timeout', 'network_error',
      'invalid_response', 'persistence_failed', 'stale_run'
    )
  ),
  constraint briefing_generation_source_summary_check check (
    source_packet_sha256 ~ '^[0-9a-f]{64}$'
    and source_count between 1 and 12
    and source_character_count between 1 and 30000
  ),
  constraint briefing_generation_timestamp_order_check check (
    started_at >= created_at
    and (completed_at is null or completed_at between started_at and updated_at)
  ),
  constraint briefing_generation_state_shape_check check (
    (
      status = 'running'
      and selected_model is null
      and attempt_count = 0
      and fallback_used = false
      and prompt_tokens is null
      and completion_tokens is null
      and total_tokens is null
      and provider_reported_cost_usd is null
      and failure_code is null
      and briefing_id is null
      and completed_at is null
    )
    or (
      status = 'completed'
      and selected_model is not null
      and attempt_count between 1 and 2
      and (
        (attempt_count = 1 and fallback_used = false and selected_model = primary_model)
        or (
          attempt_count = 2 and fallback_used = true
          and fallback_model is not null and selected_model = fallback_model
        )
      )
      and failure_code is null
      and briefing_id is not null
      and completed_at is not null
    )
    or (
      status = 'failed'
      and selected_model is null
      and attempt_count between 0 and 2
      and failure_code is not null
      and failure_code <> 'stale_run'
      and briefing_id is null
      and completed_at is not null
      and prompt_tokens is null
      and completion_tokens is null
      and total_tokens is null
      and provider_reported_cost_usd is null
    )
    or (
      status = 'abandoned'
      and selected_model is null
      and attempt_count = 0
      and fallback_used = false
      and failure_code = 'stale_run'
      and briefing_id is null
      and completed_at is not null
      and prompt_tokens is null
      and completion_tokens is null
      and total_tokens is null
      and provider_reported_cost_usd is null
    )
  )
);

create index briefing_generation_runs_owner_created_idx
  on public.briefing_generation_runs (requested_by, created_at desc);
create index briefing_generation_runs_status_created_idx
  on public.briefing_generation_runs (status, created_at);
create index briefing_generation_runs_date_created_idx
  on public.briefing_generation_runs (briefing_date, created_at desc);
create index briefing_generation_runs_stale_idx
  on public.briefing_generation_runs (started_at)
  where status = 'running';

create trigger briefing_generation_runs_updated_at
before update on public.briefing_generation_runs
for each row execute function private.set_updated_at();

alter table public.briefing_generation_runs enable row level security;

create policy "briefing_generation_runs_owner_select"
on public.briefing_generation_runs for select to authenticated
using (requested_by = auth.uid() and private.is_approved_admin());

revoke all on public.briefing_generation_runs from public, anon, authenticated, service_role;
grant select on public.briefing_generation_runs to authenticated;

create or replace function public.reserve_briefing_generation_run(
  p_idempotency_key uuid,
  p_briefing_date date,
  p_prompt_version text,
  p_output_schema_version text,
  p_primary_model text,
  p_fallback_model text,
  p_source_packet_sha256 text,
  p_source_count smallint,
  p_source_character_count integer,
  p_daily_limit smallint
)
returns table (run_id uuid, run_status text, briefing_id uuid, is_new boolean)
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  existing_run public.briefing_generation_runs%rowtype;
  new_run public.briefing_generation_runs%rowtype;
  utc_day_start timestamptz := date_trunc('day', timezone('utc', now())) at time zone 'utc';
begin
  if caller_id is null or not private.is_approved_admin() then
    raise exception 'forbidden';
  end if;
  if p_daily_limit is null or p_daily_limit < 1 or p_daily_limit > 5 then
    raise exception 'invalid_daily_limit';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(caller_id::text || ':' || utc_day_start::date::text, 0)
  );

  select * into existing_run
  from public.briefing_generation_runs as generation_run
  where generation_run.requested_by = caller_id
    and generation_run.idempotency_key = p_idempotency_key
  for update;

  if found then
    if existing_run.briefing_date <> p_briefing_date
      or existing_run.prompt_version <> p_prompt_version
      or existing_run.output_schema_version <> p_output_schema_version
      or existing_run.primary_model <> p_primary_model
      or existing_run.fallback_model is distinct from p_fallback_model
      or existing_run.source_packet_sha256 <> p_source_packet_sha256
      or existing_run.source_count <> p_source_count
      or existing_run.source_character_count <> p_source_character_count then
      raise exception 'idempotency_conflict';
    end if;

    return query select
      existing_run.id,
      case
        when existing_run.status = 'running'
          and existing_run.started_at < now() - interval '10 minutes' then 'stale'
        when existing_run.status = 'running' then 'in_progress'
        else existing_run.status
      end,
      existing_run.briefing_id,
      false;
    return;
  end if;

  if (
    select count(*)
    from public.briefing_generation_runs as generation_run
    where generation_run.requested_by = caller_id
      and generation_run.created_at >= utc_day_start
      and generation_run.created_at < utc_day_start + interval '1 day'
  ) >= p_daily_limit then
    raise exception 'daily_limit_reached';
  end if;

  insert into public.briefing_generation_runs (
    requested_by, idempotency_key, briefing_date, prompt_version,
    output_schema_version, primary_model, fallback_model,
    source_packet_sha256, source_count, source_character_count
  ) values (
    caller_id, p_idempotency_key, p_briefing_date, p_prompt_version,
    p_output_schema_version, p_primary_model, p_fallback_model,
    p_source_packet_sha256, p_source_count, p_source_character_count
  ) returning * into new_run;

  insert into public.audit_logs (
    actor_id, action, table_name, record_id, old_data, new_data, request_id
  ) values (
    caller_id, 'briefing.generate.started', 'briefing_generation_runs',
    new_run.id, null, jsonb_build_object('status', 'running'),
    p_idempotency_key::text
  );

  return query select new_run.id, 'in_progress'::text, null::uuid, true;
end;
$$;

create or replace function public.complete_briefing_generation_run(
  p_run_id uuid,
  p_draft jsonb,
  p_source_manifest jsonb,
  p_selected_model text,
  p_attempt_count smallint,
  p_fallback_used boolean,
  p_prompt_tokens bigint,
  p_completion_tokens bigint,
  p_total_tokens bigint,
  p_provider_reported_cost_usd numeric
)
returns table (run_id uuid, run_status text, briefing_id uuid)
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  target_run public.briefing_generation_runs%rowtype;
  new_briefing_id uuid;
  item_value jsonb;
  source_value jsonb;
  item_id uuid;
  item_position integer := 0;
begin
  if caller_id is null or not private.is_approved_admin() then
    raise exception 'forbidden';
  end if;

  select * into target_run
  from public.briefing_generation_runs as generation_run
  where generation_run.id = p_run_id and generation_run.requested_by = caller_id
  for update;
  if not found or target_run.status <> 'running' then
    raise exception 'invalid_run_state';
  end if;
  if target_run.started_at < now() - interval '10 minutes' then
    raise exception 'invalid_run_state';
  end if;
  if p_selected_model is null
    or (p_selected_model <> target_run.primary_model
      and p_selected_model is distinct from target_run.fallback_model)
    or p_attempt_count is null or p_attempt_count not between 1 and 2
    or p_fallback_used is null
    or (p_fallback_used and (p_attempt_count <> 2 or target_run.fallback_model is null))
    or (p_fallback_used and p_selected_model is distinct from target_run.fallback_model)
    or (not p_fallback_used and (p_attempt_count <> 1 or p_selected_model <> target_run.primary_model))
    or (p_prompt_tokens is not null and p_prompt_tokens < 0)
    or (p_completion_tokens is not null and p_completion_tokens < 0)
    or (p_total_tokens is not null and p_total_tokens < 0)
    or (p_provider_reported_cost_usd is not null
      and (p_provider_reported_cost_usd < 0 or p_provider_reported_cost_usd > 1000000)) then
    raise exception 'invalid_completion_metadata';
  end if;

  if jsonb_typeof(p_draft) <> 'object'
    or (select count(*) from jsonb_object_keys(p_draft)) <> 5
    or not (p_draft ?& array['title','executive_summary','categories','actionable_ideas','items'])
    or p_draft->>'title' is null
    or char_length(p_draft->>'title') not between 1 and 180
    or p_draft->>'executive_summary' is null
    or char_length(p_draft->>'executive_summary') not between 1 and 10000
    or jsonb_typeof(p_draft->'categories') <> 'array'
    or jsonb_array_length(p_draft->'categories') > 10
    or jsonb_typeof(p_draft->'actionable_ideas') <> 'array'
    or jsonb_array_length(p_draft->'actionable_ideas') > 10
    or jsonb_typeof(p_draft->'items') <> 'array'
    or jsonb_array_length(p_draft->'items') not between 1 and 20 then
    raise exception 'invalid_draft';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_draft->'categories') as category(value)
    where jsonb_typeof(category.value) <> 'string'
      or char_length(category.value #>> '{}') not between 1 and 120
      or (category.value #>> '{}') not in (
        'Business & Startups', 'Global Economy', 'US & Canada',
        'Finance & Funding', 'AI & Technology', 'Marketing & SEO',
        'Business Opportunities'
      )
  ) or exists (
    select 1 from jsonb_array_elements(p_draft->'actionable_ideas') as idea(value)
    where jsonb_typeof(idea.value) <> 'string'
      or char_length(idea.value #>> '{}') not between 1 and 1000
  ) then
    raise exception 'invalid_draft';
  end if;
  if jsonb_typeof(p_source_manifest) <> 'array'
    or jsonb_array_length(p_source_manifest) not between 1 and 12 then
    raise exception 'invalid_source_manifest';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_source_manifest) as manifest(value)
    where jsonb_typeof(manifest.value) <> 'object'
      or (select count(*) from jsonb_object_keys(manifest.value)) <> 5
      or not (manifest.value ?& array['url','sourceName','publicationDate','eventDate','topic'])
      or manifest.value->>'url' is null
      or char_length(manifest.value->>'url') not between 8 and 2048
      or (manifest.value->>'url') !~ '^https://'
      or manifest.value->>'sourceName' is null
      or char_length(manifest.value->>'sourceName') not between 1 and 200
      or manifest.value->>'publicationDate' is null
      or (manifest.value->>'publicationDate') !~ '^\d{4}-\d{2}-\d{2}$'
      or manifest.value->>'eventDate' is null
      or (manifest.value->>'eventDate') !~ '^\d{4}-\d{2}-\d{2}$'
      or manifest.value->>'topic' not in (
        'Business & Startups', 'Global Economy', 'US & Canada',
        'Finance & Funding', 'AI & Technology', 'Marketing & SEO',
        'Business Opportunities'
      )
      or manifest.value->>'topic' is null
  ) then
    raise exception 'invalid_source_manifest';
  end if;

  if exists (
    select 1 from public.briefings
    where briefing_date = target_run.briefing_date and is_demo = false
  ) then
    raise exception 'briefing_date_conflict';
  end if;

  insert into public.briefings (
    briefing_date, title, slug, executive_summary, categories,
    actionable_ideas, verification_status, publication_status,
    is_demo, created_by, updated_by
  ) values (
    target_run.briefing_date,
    p_draft->>'title',
    'daily-briefing-' || to_char(target_run.briefing_date, 'YYYY-MM-DD') || '-' || left(target_run.id::text, 8),
    p_draft->>'executive_summary',
    array(select jsonb_array_elements_text(p_draft->'categories')),
    array(select jsonb_array_elements_text(p_draft->'actionable_ideas')),
    'unverified', 'draft', false, caller_id, caller_id
  ) returning id into new_briefing_id;

  for item_value in select value from jsonb_array_elements(p_draft->'items') loop
    if jsonb_typeof(item_value) <> 'object'
      or (select count(*) from jsonb_object_keys(item_value)) <> 6
      or not (item_value ?& array['category','headline','summary','why_it_matters','actionable_takeaway','sources'])
      or jsonb_typeof(item_value->'category') <> 'string'
      or item_value->>'category' is null
      or char_length(item_value->>'category') not between 1 and 120
      or not (p_draft->'categories' ? (item_value->>'category'))
      or jsonb_typeof(item_value->'headline') <> 'string'
      or item_value->>'headline' is null
      or char_length(item_value->>'headline') not between 1 and 240
      or jsonb_typeof(item_value->'summary') <> 'string'
      or item_value->>'summary' is null
      or char_length(item_value->>'summary') not between 1 and 10000
      or jsonb_typeof(item_value->'why_it_matters') <> 'string'
      or item_value->>'why_it_matters' is null
      or char_length(item_value->>'why_it_matters') not between 1 and 10000
      or jsonb_typeof(item_value->'actionable_takeaway') not in ('string', 'null')
      or (item_value->'actionable_takeaway' <> 'null'::jsonb
        and char_length(item_value->>'actionable_takeaway') not between 1 and 5000)
      or jsonb_typeof(item_value->'sources') <> 'array'
      or jsonb_array_length(item_value->'sources') not between 1 and 5 then
      raise exception 'invalid_draft_item';
    end if;

    insert into public.briefing_items (
      briefing_id, category, headline, summary, why_it_matters,
      actionable_takeaway, verification_status, position
    ) values (
      new_briefing_id, item_value->>'category', item_value->>'headline',
      item_value->>'summary', item_value->>'why_it_matters',
      item_value->>'actionable_takeaway', 'unverified', item_position
    ) returning id into item_id;

    for source_value in select value from jsonb_array_elements(item_value->'sources') loop
      if jsonb_typeof(source_value) <> 'object'
        or (select count(*) from jsonb_object_keys(source_value)) <> 4
        or not (source_value ?& array['source_name','canonical_source_url','publication_date','event_date'])
        or jsonb_typeof(source_value->'source_name') <> 'string'
        or source_value->>'source_name' is null
        or char_length(source_value->>'source_name') not between 1 and 200
        or jsonb_typeof(source_value->'canonical_source_url') <> 'string'
        or source_value->>'canonical_source_url' is null
        or char_length(source_value->>'canonical_source_url') not between 8 and 2048
        or (source_value->>'canonical_source_url') !~ '^https://'
        or jsonb_typeof(source_value->'publication_date') <> 'string'
        or source_value->>'publication_date' is null
        or (source_value->>'publication_date') !~ '^\d{4}-\d{2}-\d{2}$'
        or jsonb_typeof(source_value->'event_date') <> 'string'
        or source_value->>'event_date' is null
        or (source_value->>'event_date') !~ '^\d{4}-\d{2}-\d{2}$'
        or not exists (
          select 1 from jsonb_array_elements(p_source_manifest) as manifest(value)
          where manifest.value->>'url' = source_value->>'canonical_source_url'
            and manifest.value->>'sourceName' = source_value->>'source_name'
            and manifest.value->>'publicationDate' = source_value->>'publication_date'
            and manifest.value->>'eventDate' = source_value->>'event_date'
            and manifest.value->>'topic' = item_value->>'category'
        ) then
        raise exception 'invalid_draft_source';
      end if;

      insert into public.briefing_sources (
        briefing_item_id, source_name, canonical_source_url,
        publication_date, event_date, verification_status
      ) values (
        item_id, source_value->>'source_name', source_value->>'canonical_source_url',
        (source_value->>'publication_date')::date,
        (source_value->>'event_date')::date,
        'unverified'
      );
    end loop;
    item_position := item_position + 1;
  end loop;

  update public.briefing_generation_runs
  set status = 'completed', selected_model = p_selected_model,
      attempt_count = p_attempt_count, fallback_used = p_fallback_used,
      prompt_tokens = p_prompt_tokens, completion_tokens = p_completion_tokens,
      total_tokens = p_total_tokens,
      provider_reported_cost_usd = p_provider_reported_cost_usd,
      briefing_id = new_briefing_id, completed_at = now()
  where id = target_run.id;

  insert into public.audit_logs (
    actor_id, action, table_name, record_id, old_data, new_data
  ) values (
    caller_id, 'briefing.generate.completed', 'briefing_generation_runs',
    target_run.id, null,
    jsonb_build_object(
      'status', 'completed', 'briefing_id', new_briefing_id,
      'attempt_count', p_attempt_count, 'fallback_used', p_fallback_used
    )
  );

  return query select target_run.id, 'completed'::text, new_briefing_id;
end;
$$;

create or replace function public.fail_briefing_generation_run(
  p_run_id uuid,
  p_failure_code text,
  p_attempt_count smallint,
  p_fallback_used boolean
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  target_run public.briefing_generation_runs%rowtype;
begin
  if caller_id is null or not private.is_approved_admin() then
    raise exception 'forbidden';
  end if;
  if p_failure_code is null or p_failure_code not in (
    'authentication_failed', 'request_rejected', 'rate_limited',
    'provider_unavailable', 'timeout', 'network_error',
    'invalid_response', 'persistence_failed'
  ) or p_attempt_count not between 0 and 2 or p_fallback_used is null then
    raise exception 'invalid_failure_metadata';
  end if;

  select * into target_run
  from public.briefing_generation_runs as generation_run
  where generation_run.id = p_run_id and generation_run.requested_by = caller_id
  for update;
  if not found or target_run.status <> 'running' then
    return;
  end if;
  if p_fallback_used and target_run.fallback_model is null then
    raise exception 'invalid_failure_metadata';
  end if;

  update public.briefing_generation_runs
  set status = 'failed', failure_code = p_failure_code,
      attempt_count = p_attempt_count, fallback_used = p_fallback_used,
      completed_at = now()
  where id = target_run.id;

  insert into public.audit_logs (
    actor_id, action, table_name, record_id, old_data, new_data
  ) values (
    caller_id, 'briefing.generate.failed', 'briefing_generation_runs',
    target_run.id, null,
    jsonb_build_object(
      'status', 'failed', 'failure_code', p_failure_code,
      'attempt_count', p_attempt_count, 'fallback_used', p_fallback_used
    )
  );
end;
$$;

revoke all on function public.reserve_briefing_generation_run(
  uuid, date, text, text, text, text, text, smallint, integer, smallint
) from public, anon, service_role;
revoke all on function public.complete_briefing_generation_run(
  uuid, jsonb, jsonb, text, smallint, boolean, bigint, bigint, bigint, numeric
) from public, anon, service_role;
revoke all on function public.fail_briefing_generation_run(
  uuid, text, smallint, boolean
) from public, anon, service_role;

grant execute on function public.reserve_briefing_generation_run(
  uuid, date, text, text, text, text, text, smallint, integer, smallint
) to authenticated;
grant execute on function public.complete_briefing_generation_run(
  uuid, jsonb, jsonb, text, smallint, boolean, bigint, bigint, bigint, numeric
) to authenticated;
grant execute on function public.fail_briefing_generation_run(
  uuid, text, smallint, boolean
) to authenticated;

commit;
