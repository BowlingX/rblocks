create or replace function app_private.enforce_asset_tree_parent_shape() returns trigger as $$
declare
  parent_node_type text;
begin
  if new.parent_id is not null then
    select node_type into parent_node_type
    from app_public.asset_tree where id = new.parent_id;

    if parent_node_type is distinct from 'folder' then
      raise exception 'Assets and folders can only live inside folders or at the root';
    end if;
  end if;
  return new;
end;
$$ language plpgsql;

create or replace function app_private.mark_asset_orphan_on_tree_delete()
returns trigger security definer set search_path = pg_catalog, public language plpgsql as $$
begin
  if OLD.asset_id is null then
    return OLD;
  end if;

  -- Waits for a concurrent link of the asset (its foreign key check holds a key share lock), so
  -- the check below sees it; parallel deletes of its last nodes run one after the other.
  perform 1 from app_public.asset where id = OLD.asset_id for update;
  if exists (select 1 from app_public.asset_tree where asset_id = OLD.asset_id) then
    return OLD;
  end if;

  update app_public.asset
  set deleted_at = now(), updated_at = now()
  where id = OLD.asset_id and deleted_at is null;

  return OLD;
end;
$$;

comment on function app_private.mark_asset_orphan_on_tree_delete() is 'Soft-deletes an asset once its last tree node is removed. The retention worker purges soft-deleted assets together with their storage objects.';

create or replace function app_private.clear_asset_orphan_on_tree_link()
returns trigger security definer set search_path = pg_catalog, public language plpgsql as $$
begin
  if NEW.asset_id is not null then
    update app_public.asset
    set deleted_at = null, updated_at = now()
    where id = NEW.asset_id and deleted_at is not null;
  end if;
  return NEW;
end;
$$;

comment on function app_private.clear_asset_orphan_on_tree_link() is 'Clears the soft-delete marker when an asset is linked back into the tree before the purge window elapses.';
