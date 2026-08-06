begin;

grant insert (id)
on public.project_media_uploads
to authenticated;

commit;
