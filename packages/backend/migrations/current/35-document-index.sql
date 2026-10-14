create table app_private.document_variant_value (
  variant_id   uuid not null references app_public.document_variant(id) on delete cascade,
  field_id     integer not null references app_private.index_field(id) on delete cascade,
  text_value   text,
  num_value    double precision,
  time_value   timestamptz,
  bool_value   boolean,
  ref_value    uuid,
  in_draft     boolean not null default false,
  in_published boolean not null default false,
  constraint document_variant_value_state check (in_draft or in_published)
) with (fillfactor = 90);

comment on table app_private.document_variant_value is 'Value index of document meta: one row per variant, indexed meta field and value, flagged for draft, live meta or both. A single-valued field without a value keeps one all-null row, so sorts reach it.';

create unique index document_variant_value_key on app_private.document_variant_value
  (variant_id, field_id, text_value, num_value, time_value, bool_value, ref_value) nulls not distinct;
create index document_variant_value_text_idx on app_private.document_variant_value (field_id, text_value, variant_id)
  where text_value is not null;
create index document_variant_value_num_idx on app_private.document_variant_value (field_id, num_value, variant_id)
  where num_value is not null;
create index document_variant_value_time_idx on app_private.document_variant_value (field_id, time_value, variant_id)
  where time_value is not null;
create index document_variant_value_ref_idx on app_private.document_variant_value (field_id, ref_value, variant_id)
  where ref_value is not null;
create index document_variant_value_empty_idx on app_private.document_variant_value (field_id, variant_id)
  where num_nulls(text_value, num_value, time_value, bool_value, ref_value) = 5;

create statistics app_private.document_variant_value_text_stats (mcv, ndistinct)
  on field_id, text_value from app_private.document_variant_value;
create statistics app_private.document_variant_value_num_stats (mcv, ndistinct)
  on field_id, num_value from app_private.document_variant_value;
create statistics app_private.document_variant_value_bool_stats (mcv, ndistinct)
  on field_id, bool_value from app_private.document_variant_value;
create statistics app_private.document_variant_value_empty_stats (mcv)
  on field_id, (num_nulls(text_value, num_value, time_value, bool_value, ref_value)) from app_private.document_variant_value;

--!include functions/document-index.sql

create trigger _300_document_variant_values_insert
  after insert on app_public.document_variant
  for each row when (new.current_metadata is not null or new.published_metadata is not null)
  execute function app_private.tg__document_variant_values();
create trigger _300_document_variant_values_update
  after update of current_metadata, published_metadata on app_public.document_variant
  for each row when (
    new.current_metadata is distinct from old.current_metadata
    or new.published_metadata is distinct from old.published_metadata
  )
  execute function app_private.tg__document_variant_values();
