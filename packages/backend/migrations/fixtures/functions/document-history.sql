create or replace function app_public.document_publish_history_previous(h app_public.document_publish_history)
returns app_public.document_publish_history stable
begin atomic
  select p.* from app_public.document_publish_history p
  where p.document_id = h.document_id and p.variant_id is not distinct from h.variant_id
    and p.action = 'publish' and (p.created_at, p.id) < (h.created_at, h.id)
  order by p.created_at desc, p.id desc limit 1;
end;

comment on function app_public.document_publish_history_previous(app_public.document_publish_history) is 'The publish entry of the same variant right before this one, for comparing versions. Null for the first published version.';

grant execute on function app_public.document_publish_history_previous(app_public.document_publish_history) to ":DB_ROLE_USER";
