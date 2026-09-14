create type app_public.asset_gallery_sort as enum ('natural', 'name', 'size', 'content_type', 'created_at');

comment on type app_public.asset_gallery_sort is 'Sort field for the asset gallery listing. `natural` follows the tree order (sibling order indexes).';

--!include functions/asset-search.sql
--!include functions/asset-gallery.sql

drop trigger if exists _200_search_text on app_public.asset;
create trigger _200_search_text
  before insert or update of original_filename, alt_text, tags on app_public.asset
  for each row execute function app_private.tg__asset_search_text();

drop trigger if exists _510_sync_asset_search on app_public.asset_tree;
create trigger _510_sync_asset_search
  after insert or delete or update of name, slug, asset_id on app_public.asset_tree
  for each row execute function app_private.tg__asset_tree_search_sync();
