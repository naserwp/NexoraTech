begin;

create extension if not exists pgcrypto;
create extension if not exists citext;

create schema if not exists private;
revoke all on schema private from public;

create type public.admin_role as enum ('admin', 'editor', 'reviewer');
create type public.profile_status as enum ('invited', 'approved', 'suspended');
create type public.publication_status as enum ('draft', 'review', 'scheduled', 'published', 'archived');
create type public.verification_status as enum ('unverified', 'pending', 'verified', 'rejected');
create type public.project_stage as enum ('idea', 'research', 'planning', 'in_development', 'prototype', 'live');
create type public.milestone_status as enum ('planned', 'active', 'complete');
create type public.subscriber_status as enum ('active', 'unsubscribed', 'bounced');
create type public.asset_visibility as enum ('private', 'public');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 100),
  role public.admin_role not null default 'reviewer',
  status public.profile_status not null default 'invited',
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_approval_consistent check (
    (status = 'approved' and approved_at is not null)
    or (status <> 'approved')
  )
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 180),
  summary text not null check (char_length(summary) between 1 and 500),
  overview text not null check (char_length(overview) between 1 and 10000),
  category text not null check (char_length(category) between 1 and 120),
  status public.project_stage not null default 'idea',
  problem_or_opportunity text not null check (char_length(problem_or_opportunity) between 1 and 10000),
  proposed_solution text not null check (char_length(proposed_solution) between 1 and 10000),
  planned_features text[] not null default '{}',
  technology_plan text[] not null default '{}',
  current_progress text[] not null default '{}',
  roadmap jsonb not null default '[]'::jsonb check (jsonb_typeof(roadmap) = 'array'),
  naser_role text not null check (char_length(naser_role) between 1 and 2000),
  last_updated date not null default current_date,
  publication_status public.publication_status not null default 'draft',
  scheduled_at timestamptz,
  published_at timestamptz,
  seo_title text check (seo_title is null or char_length(seo_title) <= 70),
  seo_description text check (seo_description is null or char_length(seo_description) <= 170),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_publication_timing check (
    (publication_status = 'scheduled' and scheduled_at is not null)
    or publication_status <> 'scheduled'
  ),
  constraint projects_published_at check (
    (publication_status = 'published' and published_at is not null)
    or publication_status <> 'published'
  )
);

create table public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  description text not null check (char_length(description) between 1 and 2000),
  status public.milestone_status not null default 'planned',
  position integer not null default 0 check (position >= 0),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint milestone_completion_consistent check (
    (status = 'complete' and completed_at is not null)
    or status <> 'complete'
  )
);

create table public.experience_entries (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 180),
  industry text not null check (char_length(industry) between 1 and 160),
  summary text not null check (char_length(summary) between 1 and 500),
  business_challenge text not null check (char_length(business_challenge) between 1 and 10000),
  responsibilities text[] not null default '{}',
  planning_administration text[] not null default '{}',
  team_management text[] not null default '{}',
  payroll_accounting_coordination text[] not null default '{}',
  payment_merchant_operations text[] not null default '{}',
  product_technical_leadership text[] not null default '{}',
  automation_contribution text[] not null default '{}',
  skills_tools text[] not null default '{}',
  contribution_labels text[] not null default '{}',
  confidentiality_notice text not null check (char_length(confidentiality_notice) between 1 and 2000),
  publication_status public.publication_status not null default 'draft',
  scheduled_at timestamptz,
  published_at timestamptz,
  seo_title text check (seo_title is null or char_length(seo_title) <= 70),
  seo_description text check (seo_description is null or char_length(seo_description) <= 170),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint experience_publication_timing check (
    (publication_status = 'scheduled' and scheduled_at is not null)
    or publication_status <> 'scheduled'
  ),
  constraint experience_published_at check (
    (publication_status = 'published' and published_at is not null)
    or publication_status <> 'published'
  )
);

create table public.briefings (
  id uuid primary key default gen_random_uuid(),
  briefing_date date not null,
  title text not null check (char_length(title) between 1 and 180),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 180),
  executive_summary text not null check (char_length(executive_summary) between 1 and 10000),
  categories text[] not null default '{}',
  actionable_ideas text[] not null default '{}',
  editorial_notes text check (editorial_notes is null or char_length(editorial_notes) <= 10000),
  verification_status public.verification_status not null default 'unverified',
  publication_status public.publication_status not null default 'draft',
  is_demo boolean not null default false,
  scheduled_at timestamptz,
  published_at timestamptz,
  seo_title text check (seo_title is null or char_length(seo_title) <= 70),
  seo_description text check (seo_description is null or char_length(seo_description) <= 170),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint briefings_date_unique unique (briefing_date, is_demo),
  constraint briefings_publication_timing check (
    (publication_status = 'scheduled' and scheduled_at is not null)
    or publication_status <> 'scheduled'
  ),
  constraint briefings_verified_to_publish check (
    publication_status <> 'published'
    or (
      verification_status = 'verified'
      and published_at is not null
    )
  )
);

create table public.briefing_items (
  id uuid primary key default gen_random_uuid(),
  briefing_id uuid not null references public.briefings(id) on delete cascade,
  category text not null check (char_length(category) between 1 and 120),
  headline text not null check (char_length(headline) between 1 and 240),
  summary text not null check (char_length(summary) between 1 and 10000),
  why_it_matters text not null check (char_length(why_it_matters) between 1 and 10000),
  actionable_takeaway text check (actionable_takeaway is null or char_length(actionable_takeaway) <= 5000),
  verification_status public.verification_status not null default 'unverified',
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint briefing_item_verification_consistent check (
    (verification_status = 'verified' and verified_by is not null and verified_at is not null)
    or verification_status <> 'verified'
  )
);

create table public.briefing_sources (
  id uuid primary key default gen_random_uuid(),
  briefing_item_id uuid not null references public.briefing_items(id) on delete cascade,
  source_name text not null check (char_length(source_name) between 1 and 200),
  canonical_source_url text not null check (
    char_length(canonical_source_url) between 8 and 2048
    and canonical_source_url ~ '^https://'
  ),
  publication_date date not null,
  event_date date not null,
  verification_status public.verification_status not null default 'unverified',
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint briefing_source_url_unique unique (briefing_item_id, canonical_source_url),
  constraint briefing_source_verification_consistent check (
    (verification_status = 'verified' and verified_by is not null and verified_at is not null)
    or verification_status <> 'verified'
  )
);

create table public.contact_submissions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email citext not null check (char_length(email::text) between 3 and 254),
  subject text not null check (char_length(subject) between 1 and 160),
  message text not null check (char_length(message) between 10 and 5000),
  consent boolean not null check (consent = true),
  consent_at timestamptz not null default now(),
  source text not null default 'website' check (source = 'website'),
  status text not null default 'new' check (status in ('new', 'reviewed', 'archived', 'spam')),
  request_fingerprint text check (request_fingerprint is null or char_length(request_fingerprint) <= 128),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique check (char_length(email::text) between 3 and 254),
  consent boolean not null check (consent = true),
  consent_at timestamptz not null default now(),
  status public.subscriber_status not null default 'active',
  source text not null default 'website' check (char_length(source) between 1 and 80),
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint subscriber_unsubscribe_consistent check (
    (status = 'unsubscribed' and unsubscribed_at is not null)
    or status <> 'unsubscribed'
  )
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  storage_bucket text not null check (char_length(storage_bucket) between 1 and 100),
  storage_path text not null check (char_length(storage_path) between 1 and 1000),
  alt_text text check (alt_text is null or char_length(alt_text) <= 500),
  mime_type text not null check (char_length(mime_type) between 3 and 100),
  byte_size bigint not null check (byte_size > 0 and byte_size <= 52428800),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  visibility public.asset_visibility not null default 'private',
  publication_status public.publication_status not null default 'draft',
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_storage_object_unique unique (storage_bucket, storage_path),
  constraint public_media_must_be_published check (
    visibility <> 'public' or publication_status = 'published'
  )
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (char_length(action) between 1 and 120),
  table_name text not null check (char_length(table_name) between 1 and 120),
  record_id uuid,
  old_data jsonb,
  new_data jsonb,
  request_id text check (request_id is null or char_length(request_id) <= 128),
  created_at timestamptz not null default now()
);

create index projects_publication_idx on public.projects (publication_status, published_at desc);
create index projects_category_idx on public.projects (category);
create index project_milestones_project_idx on public.project_milestones (project_id, position);
create index experience_publication_idx on public.experience_entries (publication_status, published_at desc);
create index experience_industry_idx on public.experience_entries (industry);
create index briefings_publication_idx on public.briefings (publication_status, briefing_date desc);
create index briefings_schedule_idx on public.briefings (scheduled_at) where publication_status = 'scheduled';
create index briefing_items_briefing_idx on public.briefing_items (briefing_id, position);
create index briefing_sources_item_idx on public.briefing_sources (briefing_item_id);
create index briefing_sources_verification_idx on public.briefing_sources (verification_status, publication_date desc);
create index contact_submissions_status_idx on public.contact_submissions (status, created_at desc);
create index contact_submissions_email_idx on public.contact_submissions (email, created_at desc);
create index newsletter_status_idx on public.newsletter_subscribers (status, created_at desc);
create index media_assets_publication_idx on public.media_assets (visibility, publication_status, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_record_idx on public.audit_logs (table_name, record_id, created_at desc);

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.normalize_public_email()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.email = lower(trim(new.email::text));
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
for each row execute function private.set_updated_at();
create trigger projects_updated_at before update on public.projects
for each row execute function private.set_updated_at();
create trigger project_milestones_updated_at before update on public.project_milestones
for each row execute function private.set_updated_at();
create trigger experience_entries_updated_at before update on public.experience_entries
for each row execute function private.set_updated_at();
create trigger briefings_updated_at before update on public.briefings
for each row execute function private.set_updated_at();
create trigger briefing_items_updated_at before update on public.briefing_items
for each row execute function private.set_updated_at();
create trigger briefing_sources_updated_at before update on public.briefing_sources
for each row execute function private.set_updated_at();
create trigger contact_submissions_updated_at before update on public.contact_submissions
for each row execute function private.set_updated_at();
create trigger newsletter_subscribers_updated_at before update on public.newsletter_subscribers
for each row execute function private.set_updated_at();
create trigger media_assets_updated_at before update on public.media_assets
for each row execute function private.set_updated_at();

create trigger contact_email_normalize before insert or update of email on public.contact_submissions
for each row execute function private.normalize_public_email();
create trigger newsletter_email_normalize before insert or update of email on public.newsletter_subscribers
for each row execute function private.normalize_public_email();

commit;
