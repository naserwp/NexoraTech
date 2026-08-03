begin;

alter table public.projects
  add column cover_media_id uuid,
  add column thumbnail_media_id uuid;

alter table public.projects
  add constraint projects_cover_media_id_fkey
    foreign key (cover_media_id)
    references public.media_assets(id)
    on delete set null,
  add constraint projects_thumbnail_media_id_fkey
    foreign key (thumbnail_media_id)
    references public.media_assets(id)
    on delete set null;

create index projects_cover_media_idx
  on public.projects (cover_media_id);

create index projects_thumbnail_media_idx
  on public.projects (thumbnail_media_id);

commit;
