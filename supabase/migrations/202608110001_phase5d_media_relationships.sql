begin;

alter table public.media_assets
  add column source_url text,
  add constraint media_assets_source_url_check check (
    source_url is null or (
      char_length(source_url) between 8 and 2048
      and source_url ~ '^https://'
    )
  );

create table public.content_media_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade,
  article_id uuid references public.articles(id) on delete cascade,
  briefing_id uuid references public.briefings(id) on delete cascade,
  media_asset_id uuid not null references public.media_assets(id) on delete restrict,
  position integer not null,
  alt_text text,
  caption text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint content_media_one_parent_check check (
    num_nonnulls(project_id, article_id, briefing_id) = 1
  ),
  constraint content_media_position_check check (position >= 0),
  constraint content_media_alt_text_check check (
    alt_text is null or char_length(alt_text) between 1 and 500
  ),
  constraint content_media_caption_check check (
    caption is null or char_length(caption) between 1 and 1000
  ),
  constraint content_media_project_unique unique (project_id, media_asset_id),
  constraint content_media_article_unique unique (article_id, media_asset_id),
  constraint content_media_briefing_unique unique (briefing_id, media_asset_id),
  constraint content_media_project_position_unique unique (project_id, position),
  constraint content_media_article_position_unique unique (article_id, position),
  constraint content_media_briefing_position_unique unique (briefing_id, position)
);

create index content_media_asset_idx on public.content_media_items (media_asset_id);
create index content_media_project_order_idx on public.content_media_items (project_id, position) where project_id is not null;
create index content_media_article_order_idx on public.content_media_items (article_id, position) where article_id is not null;
create index content_media_briefing_order_idx on public.content_media_items (briefing_id, position) where briefing_id is not null;

create trigger content_media_items_updated_at
before update on public.content_media_items
for each row execute function private.set_updated_at();

alter table public.content_media_items enable row level security;

create policy "content_media_admin_all"
on public.content_media_items for all to authenticated
using (private.is_approved_admin())
with check (private.is_approved_admin());

create policy "content_media_public_read_published"
on public.content_media_items for select to anon, authenticated
using (
  exists (
    select 1 from public.media_assets m
    where m.id = media_asset_id
      and m.visibility = 'public'
      and m.publication_status = 'published'
  )
  and (
    (project_id is not null and exists (
      select 1 from public.projects p where p.id = project_id
        and p.publication_status = 'published' and p.published_at <= now()
    ))
    or (article_id is not null and exists (
      select 1 from public.articles a where a.id = article_id
        and a.publication_status = 'published' and a.published_at <= now()
    ))
    or (briefing_id is not null and exists (
      select 1 from public.briefings b where b.id = briefing_id
        and b.publication_status = 'published' and b.published_at <= now()
    ))
  )
);

revoke all on public.content_media_items from public, anon, authenticated, service_role;
grant select on public.content_media_items to anon;
grant select, insert, update, delete on public.content_media_items to authenticated;
grant select, insert, update, delete on public.content_media_items to service_role;

commit;
