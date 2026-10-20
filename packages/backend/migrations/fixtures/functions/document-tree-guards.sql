create or replace function app_private.enforce_document_tree_parent_shape() returns trigger as $$
declare
  parent_node_type text;
  parent_slug text;
begin
  if new.parent_id is not null and (
    tg_op = 'INSERT'
    or new.parent_id is distinct from old.parent_id
    or new.node_type is distinct from old.node_type
  ) then
    select node_type, slug into parent_node_type, parent_slug
    from app_public.document_tree where id = new.parent_id;

    if new.node_type = 'folder' and parent_node_type is distinct from 'folder' then
      raise exception 'Folders can only live inside folders or at the root';
    end if;

    if parent_slug = '' then
      raise exception 'The homepage cannot contain other nodes' using errcode = 'BL010';
    end if;
  end if;

  if new.slug = '' and tg_op = 'UPDATE' and exists (
    select 1 from app_public.document_tree where parent_id = new.id
  ) then
    raise exception 'The homepage cannot contain other nodes' using errcode = 'BL010';
  end if;

  if new.slug = '' and (tg_op = 'INSERT' or old.slug is distinct from '') and exists (
    select 1 from app_public.document_tree where slug_path = '' and id <> new.id
  ) then
    raise exception 'The site has a homepage already' using errcode = 'BL025';
  end if;
  return new;
end;
$$ language plpgsql;
