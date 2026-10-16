create or replace function app_public.publish_document(
  p_document_id uuid,
  p_variant_id  uuid default null
) returns app_public.document as $$
declare
  doc app_public.document;
  user_id text := app_public.current_user_id();
  publish_id uuid;
  op_id uuid;
  v_variant_id uuid := coalesce(p_variant_id, app_private.baseline_variant_id(p_document_id));
  v_before jsonb;
  v_before_metadata jsonb;
  v_variant_document_id uuid;
  v_op_status text;
  v_op_error text;
begin
  perform app_private.assert_publisher();
  perform app_private.lock_tree('app_public.published_tree');

  select published_data, published_metadata, document_id
    into v_before, v_before_metadata, v_variant_document_id
  from app_public.document_variant
  where id = v_variant_id;

  if v_variant_id is null then
    raise exception 'document % has no variants', p_document_id;
  end if;
  if v_variant_document_id is distinct from p_document_id then
    raise exception 'Variant % does not belong to document %', v_variant_id, p_document_id
      using errcode = 'object_not_in_prerequisite_state';
  end if;

  insert into app_public.publish (status, created_by, submitted_by, submitted_via, submitted_at, contributors)
  values ('applying', user_id, user_id, app_public.current_client_id(), now(), array[user_id])
  returning id into publish_id;

  insert into app_public.publish_operation
    (publish_id, tree, operation, target_id, status, created_by,
     before_published_content, before_published_metadata)
  values
    (publish_id, coalesce(app_private.tree_kind_for_document(p_document_id), 'document'),
     'publish_content', v_variant_id, 'pending', user_id,
     v_before, v_before_metadata)
  returning id into op_id;

  -- apply_publish_content swallows exceptions to set op.status='failed' (so
  -- the batch worker can keep processing other ops). For this synchronous
  -- single-op path that's wrong; verify the op landed and abort the whole
  -- transaction otherwise so we don't mutate published_tree + audit on a
  -- failed apply.
  perform app_private.apply_publish_content(op_id);

  select status, error_reason into v_op_status, v_op_error
  from app_public.publish_operation where id = op_id;
  if v_op_status <> 'applied' then
    raise exception 'publish_document failed: %', coalesce(v_op_error, 'unknown');
  end if;

  perform app_private.upsert_published_tree_for_document(p_document_id);
  perform app_private.upsert_published_symbol_for_document(p_document_id);

  update app_public.publish set status = 'applied', applied_at = now() where id = publish_id;

  perform app_private.write_publish_audit(publish_id);

  select * into strict doc from app_public.document where id = p_document_id;
  return doc;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.publish_document(uuid, uuid) is 'Publishes a single document synchronously. With `pVariantId` null, publishes the baseline variant.';

grant execute on function app_public.publish_document(uuid, uuid) to ":DB_ROLE_USER";
