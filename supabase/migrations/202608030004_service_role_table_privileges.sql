begin;

grant select, insert, update, delete on table
  public.profiles,
  public.projects,
  public.project_milestones,
  public.experience_entries,
  public.briefings,
  public.briefing_items,
  public.briefing_sources,
  public.contact_submissions,
  public.newsletter_subscribers,
  public.media_assets,
  public.audit_logs
to service_role;

alter default privileges for role postgres in schema public
grant select, insert, update, delete on tables to service_role;

commit;
