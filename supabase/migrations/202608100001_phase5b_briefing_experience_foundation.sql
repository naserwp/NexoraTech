begin;

alter table public.briefings
  add column featured_media_id uuid references public.media_assets(id) on delete set null,
  add column image_alt_text text,
  add column image_attribution text,
  add column canonical_url text,
  add column open_graph_title text,
  add column open_graph_description text,
  add column twitter_title text,
  add column twitter_description text,
  add column structured_data_type text not null default 'NewsArticle',
  add column reading_time_minutes integer,
  add constraint briefings_image_alt_text_check check (
    image_alt_text is null or char_length(image_alt_text) between 1 and 500
  ),
  add constraint briefings_image_attribution_check check (
    image_attribution is null or char_length(image_attribution) between 1 and 500
  ),
  add constraint briefings_canonical_url_check check (
    canonical_url is null or (
      char_length(canonical_url) between 8 and 2048
      and canonical_url ~ '^https://'
    )
  ),
  add constraint briefings_open_graph_title_check check (
    open_graph_title is null or char_length(open_graph_title) between 1 and 95
  ),
  add constraint briefings_open_graph_description_check check (
    open_graph_description is null or char_length(open_graph_description) between 1 and 300
  ),
  add constraint briefings_twitter_title_check check (
    twitter_title is null or char_length(twitter_title) between 1 and 70
  ),
  add constraint briefings_twitter_description_check check (
    twitter_description is null or char_length(twitter_description) between 1 and 200
  ),
  add constraint briefings_structured_data_type_check check (
    structured_data_type in ('Article', 'NewsArticle')
  ),
  add constraint briefings_reading_time_check check (
    reading_time_minutes is null or reading_time_minutes between 1 and 120
  ),
  add constraint briefings_featured_media_alt_check check (
    featured_media_id is null or image_alt_text is not null
  );

alter table public.briefing_items
  add column reviewer_notes text,
  add constraint briefing_items_reviewer_notes_check check (
    reviewer_notes is null or char_length(reviewer_notes) <= 5000
  );

alter table public.briefing_sources
  add column position integer not null default 0,
  add column reviewer_notes text,
  add constraint briefing_sources_position_check check (position >= 0),
  add constraint briefing_sources_reviewer_notes_check check (
    reviewer_notes is null or char_length(reviewer_notes) <= 5000
  );

alter table public.experience_entries
  add column position integer not null default 0,
  add constraint experience_entries_position_check check (position >= 0);

create index briefings_featured_media_idx
  on public.briefings (featured_media_id)
  where featured_media_id is not null;
create index briefing_sources_order_idx
  on public.briefing_sources (briefing_item_id, position, created_at);
create index experience_entries_order_idx
  on public.experience_entries (position, published_at desc);

create or replace function private.enforce_phase5b_briefing_publishable()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.publication_status = 'published' then
    if new.seo_title is null or new.seo_description is null then
      raise exception 'Published briefings require SEO title and description.';
    end if;
    if new.featured_media_id is not null and not exists (
      select 1 from public.media_assets
      where id = new.featured_media_id
        and visibility = 'public'
        and publication_status = 'published'
    ) then
      raise exception 'Featured media must be an approved public media asset.';
    end if;
  end if;
  return new;
end;
$$;

create trigger briefings_phase5b_publish_guard
before insert or update of publication_status, seo_title, seo_description,
  featured_media_id, image_alt_text
on public.briefings
for each row execute function private.enforce_phase5b_briefing_publishable();

revoke all on function private.enforce_phase5b_briefing_publishable() from public;

create table public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  in_app_enabled boolean not null default false,
  browser_push_enabled boolean not null default false,
  email_enabled boolean not null default false,
  frequency text not null default 'off' check (frequency in ('off', 'daily', 'weekly')),
  preferred_topics text[] not null default '{}',
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 100),
  disabled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notification_preferences_disabled_check check (
    disabled_at is null or (
      in_app_enabled = false and browser_push_enabled = false
      and email_enabled = false and frequency = 'off'
    )
  )
);

create table public.personalization_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  consent_enabled boolean not null default false,
  consent_version text,
  consented_at timestamptz,
  withdrawn_at timestamptz,
  followed_topics text[] not null default '{}',
  reading_preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint personalization_consent_check check (
    (
      consent_enabled = true and consent_version is not null
      and char_length(consent_version) between 1 and 40
      and consented_at is not null and withdrawn_at is null
    ) or (
      consent_enabled = false and followed_topics = '{}'
      and reading_preferences = '{}'::jsonb
    )
  ),
  constraint personalization_preferences_object_check check (
    jsonb_typeof(reading_preferences) = 'object'
  )
);

create table public.saved_briefings (
  user_id uuid not null references auth.users(id) on delete cascade,
  briefing_id uuid not null references public.briefings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, briefing_id)
);

create table public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  briefing_id uuid not null references public.briefings(id) on delete restrict,
  channel text not null check (channel in ('in_app', 'browser_push', 'email')),
  idempotency_key text not null check (char_length(idempotency_key) between 16 and 160),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'suppressed')),
  provider_message_id text,
  failure_code text,
  attempted_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notification_deliveries_unique unique (user_id, briefing_id, channel),
  constraint notification_deliveries_idempotency_unique unique (idempotency_key),
  constraint notification_deliveries_provider_check check (
    provider_message_id is null or char_length(provider_message_id) <= 255
  ),
  constraint notification_deliveries_failure_check check (
    failure_code is null or char_length(failure_code) <= 80
  ),
  constraint notification_deliveries_sent_check check (
    status <> 'sent' or delivered_at is not null
  )
);

create index saved_briefings_user_created_idx
  on public.saved_briefings (user_id, created_at desc);
create index notification_deliveries_user_created_idx
  on public.notification_deliveries (user_id, created_at desc);
create index notification_deliveries_status_idx
  on public.notification_deliveries (status, created_at)
  where status in ('pending', 'failed');

create trigger notification_preferences_updated_at
before update on public.notification_preferences
for each row execute function private.set_updated_at();
create trigger personalization_preferences_updated_at
before update on public.personalization_preferences
for each row execute function private.set_updated_at();
create trigger notification_deliveries_updated_at
before update on public.notification_deliveries
for each row execute function private.set_updated_at();

alter table public.notification_preferences enable row level security;
alter table public.personalization_preferences enable row level security;
alter table public.saved_briefings enable row level security;
alter table public.notification_deliveries enable row level security;

create policy "notification_preferences_self_select"
on public.notification_preferences for select to authenticated
using (user_id = auth.uid());
create policy "notification_preferences_self_insert"
on public.notification_preferences for insert to authenticated
with check (user_id = auth.uid());
create policy "notification_preferences_self_update"
on public.notification_preferences for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notification_preferences_self_delete"
on public.notification_preferences for delete to authenticated
using (user_id = auth.uid());

create policy "personalization_preferences_self_select"
on public.personalization_preferences for select to authenticated
using (user_id = auth.uid());
create policy "personalization_preferences_self_insert"
on public.personalization_preferences for insert to authenticated
with check (user_id = auth.uid());
create policy "personalization_preferences_self_update"
on public.personalization_preferences for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "personalization_preferences_self_delete"
on public.personalization_preferences for delete to authenticated
using (user_id = auth.uid());

create policy "saved_briefings_self_select"
on public.saved_briefings for select to authenticated
using (user_id = auth.uid());
create policy "saved_briefings_self_insert"
on public.saved_briefings for insert to authenticated
with check (
  user_id = auth.uid() and exists (
    select 1 from public.briefings
    where briefings.id = saved_briefings.briefing_id
      and briefings.publication_status = 'published'
      and briefings.verification_status = 'verified'
      and briefings.published_at <= now()
  )
);
create policy "saved_briefings_self_delete"
on public.saved_briefings for delete to authenticated
using (user_id = auth.uid());

create policy "notification_deliveries_self_select"
on public.notification_deliveries for select to authenticated
using (user_id = auth.uid());

revoke all on public.notification_preferences, public.personalization_preferences,
  public.saved_briefings, public.notification_deliveries
from public, anon, authenticated, service_role;

grant select, insert, update, delete on public.notification_preferences,
  public.personalization_preferences to authenticated;
grant select, insert, delete on public.saved_briefings to authenticated;
grant select on public.notification_deliveries to authenticated;

commit;
