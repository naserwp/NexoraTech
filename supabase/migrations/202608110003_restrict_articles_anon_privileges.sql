begin;

revoke all privileges on table public.articles from anon;
grant select on table public.articles to anon;

commit;
