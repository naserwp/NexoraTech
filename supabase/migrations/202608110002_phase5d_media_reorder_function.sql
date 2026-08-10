begin;

create function public.reorder_content_media_item(p_item_id uuid, p_direction text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_item public.content_media_items%rowtype;
  adjacent_item public.content_media_items%rowtype;
  marker integer;
begin
  if not private.is_approved_admin() then
    raise exception 'Administrator authorization required.' using errcode = '42501';
  end if;
  if p_direction not in ('up', 'down') then return false; end if;

  select * into current_item from public.content_media_items where id = p_item_id for update;
  if not found then return false; end if;

  select * into adjacent_item
  from public.content_media_items
  where (project_id is not distinct from current_item.project_id)
    and (article_id is not distinct from current_item.article_id)
    and (briefing_id is not distinct from current_item.briefing_id)
    and case when p_direction = 'up' then position < current_item.position else position > current_item.position end
  order by case when p_direction = 'up' then position end desc,
           case when p_direction = 'down' then position end asc
  limit 1 for update;
  if not found then return true; end if;

  select coalesce(max(position), 0) + 1 into marker
  from public.content_media_items
  where (project_id is not distinct from current_item.project_id)
    and (article_id is not distinct from current_item.article_id)
    and (briefing_id is not distinct from current_item.briefing_id);

  update public.content_media_items set position = marker where id = current_item.id;
  update public.content_media_items set position = current_item.position where id = adjacent_item.id;
  update public.content_media_items set position = adjacent_item.position where id = current_item.id;
  return true;
end;
$$;

revoke all on function public.reorder_content_media_item(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.reorder_content_media_item(uuid, text) to authenticated;

commit;
