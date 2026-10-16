--!include functions/variant-cache-invalidation.sql
--!include functions/worker-jobs.sql
--!include functions/variant-windows.sql

create trigger _800_collect_variant_window_insert
  after insert on app_public.document_variant
  for each row when (
    new.status in ('published', 'changed') and new.published_data is not null
    and coalesce(new.start_at, new.end_at) is not null
  )
  execute function app_private.tg__collect_variant_window();
create trigger _800_collect_variant_window_update
  after update of start_at, end_at, status, published_data on app_public.document_variant
  for each row when (
    coalesce(new.start_at, new.end_at, old.start_at, old.end_at) is not null
    and (
      (new.status in ('published', 'changed') and new.published_data is not null)
      or (old.status in ('published', 'changed') and old.published_data is not null)
    )
    and (
      new.start_at is distinct from old.start_at or new.end_at is distinct from old.end_at
      or (new.status in ('published', 'changed') and new.published_data is not null)
        is distinct from (old.status in ('published', 'changed') and old.published_data is not null)
    )
  )
  execute function app_private.tg__collect_variant_window();
create trigger _800_collect_variant_window_delete
  after delete on app_public.document_variant
  for each row when (
    old.status in ('published', 'changed') and old.published_data is not null
    and coalesce(old.start_at, old.end_at) is not null
  )
  execute function app_private.tg__collect_variant_window();

create trigger _810_schedule_variant_windows
  after insert or update of start_at, end_at, status, published_data or delete on app_public.document_variant
  for each statement execute function app_private.tg__schedule_variant_windows();
