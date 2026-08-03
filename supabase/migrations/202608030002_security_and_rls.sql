begin;

create or replace function private.is_approved_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and status = 'approved'
  );
$$;

revoke all on function private.is_approved_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_approved_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_milestones enable row level security;
alter table public.experience_entries enable row level security;
alter table public.briefings enable row level security;
alter table public.briefing_items enable row level security;
alter table public.briefing_sources enable row level security;
alter table public.contact_submissions enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.media_assets enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles_select_self_or_admin"
on public.profiles for select to authenticated
using (id = auth.uid() or private.is_approved_admin());

create policy "profiles_admin_insert"
on public.profiles for insert to authenticated
with check (private.is_approved_admin());
create policy "profiles_admin_update"
on public.profiles for update to authenticated
using (private.is_approved_admin())
with check (private.is_approved_admin());
create policy "profiles_admin_delete"
on public.profiles for delete to authenticated
using (private.is_approved_admin());

create policy "projects_public_read_published"
on public.projects for select to anon, authenticated
using (publication_status = 'published' and published_at <= now());
create policy "projects_admin_all"
on public.projects for all to authenticated
using (private.is_approved_admin())
with check (private.is_approved_admin());

create policy "project_milestones_public_read"
on public.project_milestones for select to anon, authenticated
using (
  exists (
    select 1 from public.projects
    where projects.id = project_milestones.project_id
      and projects.publication_status = 'published'
      and projects.published_at <= now()
  )
);
create policy "project_milestones_admin_all"
on public.project_milestones for all to authenticated
using (private.is_approved_admin())
with check (private.is_approved_admin());

create policy "experience_public_read_published"
on public.experience_entries for select to anon, authenticated
using (publication_status = 'published' and published_at <= now());
create policy "experience_admin_all"
on public.experience_entries for all to authenticated
using (private.is_approved_admin())
with check (private.is_approved_admin());

create policy "briefings_public_read_verified"
on public.briefings for select to anon, authenticated
using (
  publication_status = 'published'
  and verification_status = 'verified'
  and published_at <= now()
);
create policy "briefings_admin_all"
on public.briefings for all to authenticated
using (private.is_approved_admin())
with check (private.is_approved_admin());

create policy "briefing_items_public_read_verified"
on public.briefing_items for select to anon, authenticated
using (
  verification_status = 'verified'
  and exists (
    select 1 from public.briefings
    where briefings.id = briefing_items.briefing_id
      and briefings.publication_status = 'published'
      and briefings.verification_status = 'verified'
      and briefings.published_at <= now()
  )
);
create policy "briefing_items_admin_all"
on public.briefing_items for all to authenticated
using (private.is_approved_admin())
with check (private.is_approved_admin());

create policy "briefing_sources_public_read_verified"
on public.briefing_sources for select to anon, authenticated
using (
  verification_status = 'verified'
  and exists (
    select 1
    from public.briefing_items
    join public.briefings on briefings.id = briefing_items.briefing_id
    where briefing_items.id = briefing_sources.briefing_item_id
      and briefing_items.verification_status = 'verified'
      and briefings.publication_status = 'published'
      and briefings.verification_status = 'verified'
      and briefings.published_at <= now()
  )
);
create policy "briefing_sources_admin_all"
on public.briefing_sources for all to authenticated
using (private.is_approved_admin())
with check (private.is_approved_admin());

create policy "contact_public_insert"
on public.contact_submissions for insert to anon, authenticated
with check (
  consent = true
  and source = 'website'
  and status = 'new'
  and char_length(name) between 1 and 100
  and char_length(email::text) between 3 and 254
  and char_length(subject) between 1 and 160
  and char_length(message) between 10 and 5000
);
create policy "contact_admin_read"
on public.contact_submissions for select to authenticated
using (private.is_approved_admin());
create policy "contact_admin_update"
on public.contact_submissions for update to authenticated
using (private.is_approved_admin())
with check (private.is_approved_admin());
create policy "contact_admin_delete"
on public.contact_submissions for delete to authenticated
using (private.is_approved_admin());

create policy "newsletter_public_insert"
on public.newsletter_subscribers for insert to anon, authenticated
with check (
  consent = true
  and status = 'active'
  and char_length(email::text) between 3 and 254
);
create policy "newsletter_admin_read"
on public.newsletter_subscribers for select to authenticated
using (private.is_approved_admin());
create policy "newsletter_admin_update"
on public.newsletter_subscribers for update to authenticated
using (private.is_approved_admin())
with check (private.is_approved_admin());
create policy "newsletter_admin_delete"
on public.newsletter_subscribers for delete to authenticated
using (private.is_approved_admin());

create policy "media_public_read_published"
on public.media_assets for select to anon, authenticated
using (visibility = 'public' and publication_status = 'published');
create policy "media_admin_all"
on public.media_assets for all to authenticated
using (private.is_approved_admin())
with check (private.is_approved_admin());

create policy "audit_admin_select"
on public.audit_logs for select to authenticated
using (private.is_approved_admin());
create policy "audit_admin_insert"
on public.audit_logs for insert to authenticated
with check (private.is_approved_admin() and actor_id = auth.uid());

revoke all on all tables in schema public from anon, authenticated;

grant select on public.projects, public.project_milestones, public.experience_entries,
  public.briefings, public.briefing_items, public.briefing_sources, public.media_assets
to anon, authenticated;

grant select, insert, update, delete on public.profiles, public.projects,
  public.project_milestones, public.experience_entries, public.briefings,
  public.briefing_items, public.briefing_sources, public.media_assets
to authenticated;

grant insert (name, email, subject, message, consent, source, request_fingerprint)
on public.contact_submissions to anon, authenticated;
grant select, update, delete on public.contact_submissions to authenticated;

grant insert (email, consent, source)
on public.newsletter_subscribers to anon, authenticated;
grant select, update, delete on public.newsletter_subscribers to authenticated;

grant select, insert on public.audit_logs to authenticated;

commit;
