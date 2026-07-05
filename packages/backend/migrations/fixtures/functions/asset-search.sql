create or replace function app_private.asset_search_query(p_term text) returns tsquery as $$
  select to_tsquery('simple', string_agg(quote_literal(entry.lexeme) || ':*', ' & '))
  from unnest(to_tsvector('simple', coalesce(p_term, ''))) as entry
$$ language sql immutable parallel safe;

comment on function app_private.asset_search_query(text) is 'Builds a prefix-matching AND tsquery from raw user input. Tokenizing through to_tsvector(''simple'') applies the same normalization as the indexed document; quote_literal guards embedded quotes so arbitrary input cannot break the tsquery syntax. Null when the input normalizes to zero lexemes, which matches nothing.';

grant execute on function app_private.asset_search_query(text) to ":DB_ROLE_USER";


create or replace function app_private.asset_search_text(
  p_asset_id uuid,
  p_filename text,
  p_alt_text text,
  p_tags text[]
) returns tsvector as $$
  select setweight(to_tsvector('simple', coalesce((
           select string_agg(t.name || ' ' || t.slug, ' ')
           from app_public.asset_tree t
           where t.asset_id = p_asset_id), '')), 'A')
      || setweight(to_tsvector('simple', coalesce(array_to_string(p_tags, ' '), '')), 'B')
      || setweight(to_tsvector('simple', coalesce(p_filename, '')), 'C')
      || setweight(to_tsvector('simple', coalesce(p_alt_text, '')), 'D')
$$ language sql stable security definer;

comment on function app_private.asset_search_text(uuid, text, text, text[]) is 'Computes the full-text search document for an asset: referencing tree node names and slugs (weight A), tags (B), original filename (C) and alt text (D), all under the ''simple'' configuration so matching is language-neutral.';


create or replace function app_private.refresh_asset_search_text(p_asset_id uuid) returns void as $$
begin
  update app_public.asset
  set search_text = app_private.asset_search_text(id, original_filename, alt_text, tags)
  where id = p_asset_id;
end;
$$ language plpgsql volatile security definer;

comment on function app_private.refresh_asset_search_text(uuid) is 'Recomputes an asset''s search document, e.g. after its tree nodes change. Restricted to the search_text column via the column-listed search trigger, so it cannot recurse.';


create or replace function app_private.tg__asset_search_text() returns trigger as $$
begin
  new.search_text := app_private.asset_search_text(new.id, new.original_filename, new.alt_text, new.tags);
  return new;
end;
$$ language plpgsql security definer;

comment on function app_private.tg__asset_search_text() is 'Keeps asset.search_text in sync when the searchable asset columns change.';


create or replace function app_private.tg__asset_tree_search_sync() returns trigger as $$
begin
  if tg_op <> 'DELETE' and new.asset_id is not null then
    perform app_private.refresh_asset_search_text(new.asset_id);
  end if;
  if tg_op <> 'INSERT' and old.asset_id is not null
     and (tg_op = 'DELETE' or old.asset_id is distinct from new.asset_id) then
    perform app_private.refresh_asset_search_text(old.asset_id);
  end if;
  return null;
end;
$$ language plpgsql security definer;

comment on function app_private.tg__asset_tree_search_sync() is 'Propagates tree node changes (create, rename, re-slug, re-link, delete) into the linked asset''s search document.';
