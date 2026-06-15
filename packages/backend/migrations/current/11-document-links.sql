-- The `app_public.document_link` table previously tracked symbol references
-- written at publish time. It was per-document, but content lives per-variant,
-- so multi-variant documents had publish-A overwrite publish-B's link state.
-- Replaced by `app_public.document_variant.published_symbol_refs uuid[]`,
-- written per variant by `apply_publish_content`. See 04-documents.sql.
drop table if exists app_public.document_link cascade;
