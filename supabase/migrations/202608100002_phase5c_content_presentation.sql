begin;

alter table public.projects
  add column canonical_url text,
  add column open_graph_title text,
  add column open_graph_description text,
  add column twitter_title text,
  add column twitter_description text,
  add column position integer not null default 0,
  add column is_featured boolean not null default false,
  add constraint projects_canonical_url_check check (canonical_url is null or (char_length(canonical_url) between 8 and 2048 and canonical_url ~ '^https://')),
  add constraint projects_open_graph_title_check check (open_graph_title is null or char_length(open_graph_title) between 1 and 95),
  add constraint projects_open_graph_description_check check (open_graph_description is null or char_length(open_graph_description) between 1 and 300),
  add constraint projects_twitter_title_check check (twitter_title is null or char_length(twitter_title) between 1 and 70),
  add constraint projects_twitter_description_check check (twitter_description is null or char_length(twitter_description) between 1 and 200),
  add constraint projects_position_check check (position >= 0);

alter table public.experience_entries
  add column canonical_url text,
  add column open_graph_title text,
  add column open_graph_description text,
  add column twitter_title text,
  add column twitter_description text,
  add constraint experience_canonical_url_check check (canonical_url is null or (char_length(canonical_url) between 8 and 2048 and canonical_url ~ '^https://')),
  add constraint experience_open_graph_title_check check (open_graph_title is null or char_length(open_graph_title) between 1 and 95),
  add constraint experience_open_graph_description_check check (open_graph_description is null or char_length(open_graph_description) between 1 and 300),
  add constraint experience_twitter_title_check check (twitter_title is null or char_length(twitter_title) between 1 and 70),
  add constraint experience_twitter_description_check check (twitter_description is null or char_length(twitter_description) between 1 and 200);

alter table public.media_assets
  add column caption text,
  add column attribution text,
  add constraint media_assets_caption_check check (caption is null or char_length(caption) between 1 and 1000),
  add constraint media_assets_attribution_check check (attribution is null or char_length(attribution) between 1 and 500);

create table public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 180),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 180),
  excerpt text not null check (char_length(excerpt) between 1 and 500),
  body text not null check (char_length(body) between 1 and 50000),
  category text not null check (char_length(category) between 1 and 120),
  topics text[] not null default '{}',
  featured_media_id uuid references public.media_assets(id) on delete set null,
  image_alt_text text,
  image_caption text,
  image_attribution text,
  author_name text not null default 'Naser Hossain' check (author_name = 'Naser Hossain'),
  publication_status public.publication_status not null default 'draft',
  published_at timestamptz,
  seo_title text,
  seo_description text,
  canonical_url text,
  open_graph_title text,
  open_graph_description text,
  twitter_title text,
  twitter_description text,
  structured_data_type text not null default 'Article',
  reading_time_minutes integer,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint articles_published_at_check check (publication_status <> 'published' or published_at is not null),
  constraint articles_seo_title_check check (seo_title is null or char_length(seo_title) between 1 and 70),
  constraint articles_seo_description_check check (seo_description is null or char_length(seo_description) between 1 and 170),
  constraint articles_canonical_url_check check (canonical_url is null or (char_length(canonical_url) between 8 and 2048 and canonical_url ~ '^https://')),
  constraint articles_open_graph_title_check check (open_graph_title is null or char_length(open_graph_title) between 1 and 95),
  constraint articles_open_graph_description_check check (open_graph_description is null or char_length(open_graph_description) between 1 and 300),
  constraint articles_twitter_title_check check (twitter_title is null or char_length(twitter_title) between 1 and 70),
  constraint articles_twitter_description_check check (twitter_description is null or char_length(twitter_description) between 1 and 200),
  constraint articles_structured_data_type_check check (structured_data_type in ('Article', 'NewsArticle')),
  constraint articles_reading_time_check check (reading_time_minutes is null or reading_time_minutes between 1 and 240),
  constraint articles_featured_media_alt_check check (featured_media_id is null or image_alt_text is not null),
  constraint articles_image_alt_check check (image_alt_text is null or char_length(image_alt_text) between 1 and 500),
  constraint articles_image_caption_check check (image_caption is null or char_length(image_caption) between 1 and 1000),
  constraint articles_image_attribution_check check (image_attribution is null or char_length(image_attribution) between 1 and 500)
);

create index articles_publication_idx on public.articles (publication_status, published_at desc);
create index articles_category_idx on public.articles (category);
create index articles_featured_media_idx on public.articles (featured_media_id) where featured_media_id is not null;
create index projects_position_idx on public.projects (is_featured desc, position, published_at desc);

create trigger articles_updated_at before update on public.articles
for each row execute function private.set_updated_at();

alter table public.articles enable row level security;

create policy "articles_public_read_published" on public.articles for select to anon, authenticated
using (publication_status = 'published' and published_at <= now());
create policy "articles_admin_all" on public.articles for all to authenticated
using (private.is_approved_admin()) with check (private.is_approved_admin());

grant select on public.articles to anon;
grant select, insert, update, delete on public.articles to authenticated;
grant select, insert, update, delete on public.articles to service_role;

commit;
