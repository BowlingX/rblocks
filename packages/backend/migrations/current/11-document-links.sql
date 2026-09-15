-- Drops the pre-variant link table from dev databases; links now live in
-- document_variant.published_symbol_refs.
drop table if exists app_public.document_link cascade;
