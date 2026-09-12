--!include functions/publish-document.sql

-- Unpublishing is now an op queued into the draft publish (see
-- `app_public.queue_variant_unpublish`) and applied via
-- `app_private.apply_unpublish` when the publish is submitted. The previous
-- synchronous `unpublish_document` function was removed.

drop function if exists app_public.unpublish_document(uuid, uuid);
