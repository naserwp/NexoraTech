begin;

create or replace function private.enforce_briefing_publishable()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.publication_status = 'published' then
    if new.verification_status <> 'verified' or new.published_at is null then
      raise exception 'A published briefing must be verified and have published_at set.';
    end if;

    if not exists (
      select 1 from public.briefing_items
      where briefing_id = new.id
    ) then
      raise exception 'A published briefing must contain at least one briefing item.';
    end if;

    if exists (
      select 1
      from public.briefing_items item
      where item.briefing_id = new.id
        and (
          item.verification_status <> 'verified'
          or item.verified_by is null
          or item.verified_at is null
          or not exists (
            select 1
            from public.briefing_sources source
            where source.briefing_item_id = item.id
              and source.verification_status = 'verified'
              and source.verified_by is not null
              and source.verified_at is not null
          )
        )
    ) then
      raise exception 'Every briefing item must be verified and have a verified source before publication.';
    end if;
  end if;

  return new;
end;
$$;

create trigger briefings_publish_guard
before insert or update of publication_status, verification_status, published_at
on public.briefings
for each row execute function private.enforce_briefing_publishable();

create or replace function private.prevent_published_briefing_item_mutation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_briefing_id uuid;
begin
  target_briefing_id := coalesce(new.briefing_id, old.briefing_id);

  if exists (
    select 1 from public.briefings
    where id = target_briefing_id
      and publication_status = 'published'
  ) then
    raise exception 'Move the briefing out of published state before changing its items.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

create trigger published_briefing_item_guard
before insert or update or delete on public.briefing_items
for each row execute function private.prevent_published_briefing_item_mutation();

create or replace function private.prevent_published_briefing_source_mutation()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_item_id uuid;
begin
  target_item_id := coalesce(new.briefing_item_id, old.briefing_item_id);

  if exists (
    select 1
    from public.briefing_items
    join public.briefings on briefings.id = briefing_items.briefing_id
    where briefing_items.id = target_item_id
      and briefings.publication_status = 'published'
  ) then
    raise exception 'Move the briefing out of published state before changing its sources.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

create trigger published_briefing_source_guard
before insert or update or delete on public.briefing_sources
for each row execute function private.prevent_published_briefing_source_mutation();

revoke all on function private.enforce_briefing_publishable() from public;
revoke all on function private.prevent_published_briefing_item_mutation() from public;
revoke all on function private.prevent_published_briefing_source_mutation() from public;

commit;
