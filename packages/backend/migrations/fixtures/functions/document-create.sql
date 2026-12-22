create or replace function app_public.create_document_with_content(
  p_row_id uuid,
  p_data bytea
) returns app_public.document_variant as $$
declare
  v_doc app_public.document;
  v_variant app_public.document_variant;
begin
  perform app_private.assert_content_write();

  insert into app_public.document (id) values (p_row_id)
  on conflict (id) do nothing
  returning * into v_doc;

  if v_doc.id is null then
    select * into v_doc from app_public.document where id = p_row_id;
  end if;

  insert into app_public.document_variant
    (id, document_id, display_name, data, order_index)
  values (v_doc.id, v_doc.id, 'Default', p_data, 'a0')
  on conflict (id) do nothing
  returning * into v_variant;

  if v_variant.id is null then
    select * into v_variant from app_public.document_variant where id = v_doc.id;
  end if;

  return v_variant;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.create_document_with_content(uuid, bytea) is 'Creates a document and its baseline variant in one call. The baseline variant deliberately shares the document''s id, so a collaboration room keyed by that id resolves to it; later variants do not.';

grant execute on function app_public.create_document_with_content(uuid, bytea) to ":DB_ROLE_USER";

create or replace function app_private.baseline_variant_id(p_document_id uuid)
returns uuid
language sql stable as $$
  select id from app_public.document_variant
  where document_id = p_document_id
  order by order_index, id
  limit 1;
$$;

grant execute on function app_private.baseline_variant_id(uuid) to ":DB_ROLE_USER";

create or replace function app_private.synced_baseline_variant_id(p_document_id uuid)
returns uuid
language sql stable as $$
  select id from app_public.document_variant
  where id = app_private.baseline_variant_id(p_document_id)
    and current_content is not null;
$$;

create or replace function app_public.create_document_from_template(
  p_row_id uuid,
  p_template_id uuid
) returns app_public.create_from_template_result as $$
declare
  v_baseline uuid;
  v_data bytea;
  v_type text;
  v_result app_public.create_from_template_result;
begin
  perform app_private.assert_content_write();

  select dv.id, dv.data, dv.current_metadata->>'type'
    into v_baseline, v_data, v_type
  from app_public.document_variant dv
  where dv.id = app_private.baseline_variant_id(p_template_id);

  if v_data is null then
    raise exception 'Template % not found', p_template_id using errcode = 'no_data_found';
  end if;

  perform app_public.create_document_with_content(p_row_id, v_data);
  update app_public.document_variant d
  set current_content = t.current_content, current_metadata = t.current_metadata
  from app_public.document_variant t
  where d.id = p_row_id and t.id = v_baseline and d.current_content is null;
  perform app_private.copy_draft_refs(v_baseline, p_row_id);

  v_result.document_id := p_row_id;
  v_result.type := v_type;
  return v_result;
end;
$$ language plpgsql volatile security definer set search_path = pg_catalog, public;

comment on function app_public.create_document_from_template(uuid, uuid) is 'Creates a document by copying the baseline content and draft meta of an existing template, returning the new document id and the template''s page type.';

grant execute on function app_public.create_document_from_template(uuid, uuid) to ":DB_ROLE_USER";
