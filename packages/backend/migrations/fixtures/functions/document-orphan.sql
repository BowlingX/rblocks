create or replace function app_private.mark_document_orphan_on_tree_delete()
returns trigger security definer language plpgsql as $$
begin
  if OLD.document_id is null then
    return OLD;
  end if;

  -- Still referenced by a live row in any of the three trees? Then not orphaned.
  -- On a recursive parent_id cascade this fires once per removed node; the
  -- deleted_at-is-null guard keeps repeated fires idempotent. Deliberately does
  -- NOT read current_user_id, so system / cascade sessions still mark correctly.
  if exists (select 1 from app_public.document_tree where document_id = OLD.document_id)
     or exists (select 1 from app_public.symbol_tree where document_id = OLD.document_id)
     or exists (select 1 from app_public.template_tree where document_id = OLD.document_id)
  then
    return OLD;
  end if;

  update app_public.document
  set deleted_at = now(), updated_at = now()
  where id = OLD.document_id and deleted_at is null;

  return OLD;
end;
$$;

create or replace function app_private.clear_document_orphan_on_tree_link()
returns trigger security definer language plpgsql as $$
begin
  if NEW.document_id is not null then
    update app_public.document
    set deleted_at = null, updated_at = now()
    where id = NEW.document_id and deleted_at is not null;
  end if;
  return NEW;
end;
$$;
