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
  v_op_status text;
  v_op_error text;
begin
  perform app_private.assert_publisher();

  select published_data, published_metadata
    into v_before, v_before_metadata
  from app_public.document_variant
  where id = v_variant_id;

  if v_variant_id is null then
    raise exception 'document % has no variants', p_document_id;
  end if;

  insert into app_public.publish (status, created_by, submitted_by, submitted_at, contributors)
  values ('applying', user_id, user_id, now(), array[user_id])
  returning id into publish_id;

  insert into app_public.publish_operation
    (publish_id, tree, operation, target_id, status, created_by)
  values
    (publish_id, 'document', 'publish_content', v_variant_id, 'pending', user_id)
  returning id into op_id;

  -- apply_publish_content swallows exceptions to set op.status='failed' (so
  -- the batch worker can keep processing other ops). For this synchronous
  -- single-op path that's wrong — verify the op landed and abort the whole
  -- transaction otherwise so we don't mutate published_tree + audit on a
  -- failed apply.
  perform app_private.apply_publish_content(op_id);

  select status, error_reason into v_op_status, v_op_error
  from app_public.publish_operation where id = op_id;
  if v_op_status <> 'applied' then
    raise exception 'publish_document failed: %', coalesce(v_op_error, 'unknown');
  end if;

  perform app_private.upsert_published_tree_for_document(p_document_id);

  update app_public.publish set status = 'applied', applied_at = now() where id = publish_id;

  perform app_private.write_publish_audit(
    publish_id, 'PUBLISH_APPLIED', 1, 1, 0, 0,
    array[p_document_id]::uuid[],
    null,
    (select jsonb_build_array(jsonb_build_object(
      'documentId', p_document_id,
      'before', v_before,
      'after', v.published_data,
      'beforeMetadata', v_before_metadata,
      'afterMetadata', v.published_metadata
    ))
    from app_public.document_variant v
    where v.id = v_variant_id)
  );

  select * into strict doc from app_public.document where id = p_document_id;
  return doc;
end;
$$ language plpgsql volatile security definer;

comment on function app_public.publish_document(uuid, uuid) is 'Publishes a single document synchronously. With p_variant_id null, publishes the baseline variant (lowest order_index). Wraps the op-log infrastructure for backward compatibility.';

grant execute on function app_public.publish_document(uuid, uuid) to ":DB_ROLE_USER";


-- Unpublishing is now an op queued into the draft publish (see
-- `app_public.queue_variant_unpublish`) and applied via
-- `app_private.apply_unpublish` when the publish is submitted. The previous
-- synchronous `unpublish_document` function was removed.

drop function if exists app_public.unpublish_document(uuid, uuid);
