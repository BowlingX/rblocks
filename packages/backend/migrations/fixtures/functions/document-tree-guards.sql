create or replace function app_private.enforce_document_tree_parent_shape() returns trigger as $$
declare
  parent_node_type text;
begin
  if new.node_type = 'folder' and new.parent_id is not null then
    select node_type into parent_node_type
    from app_public.document_tree where id = new.parent_id;

    if parent_node_type is distinct from 'folder' then
      raise exception 'Folders can only live inside folders or at the root';
    end if;
  end if;
  return new;
end;
$$ language plpgsql;
