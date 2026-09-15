drop function if exists app_private.audit_admin(app_public.audit_action, text, text, text, jsonb);

create or replace function app_private.audit_admin(
  p_action app_public.audit_action,
  p_target_user_id text default null,
  p_target_client_id text default null,
  p_target_provider_id text default null,
  p_detail jsonb default null,
  p_actor_user_id text default null
) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public as $$
declare
  v_audit_id uuid := uuidv7();
begin
  insert into app_public.audit_log (id, action, entity_type, entity_id, user_id)
  values (v_audit_id, p_action, 'admin', v_audit_id, coalesce(p_actor_user_id, app_private.actor_user_id()));

  insert into app_public.audit_admin_detail (audit_id, target_user_id, target_client_id, target_provider_id, detail)
  values (v_audit_id, p_target_user_id, p_target_client_id, p_target_provider_id,
    coalesce(p_detail, '{}'::jsonb) || coalesce((
      select jsonb_strip_nulls(jsonb_build_object('name', u.name, 'email', u.email))
      from app_auth."user" u where u.id = p_target_user_id), '{}'::jsonb));

  return v_audit_id;
end;
$$;

comment on function app_private.audit_admin(app_public.audit_action, text, text, text, jsonb, text) is 'Writes one administration audit row attributed to `p_actor_user_id`, else to the current session, else to no user when the actor is not a user account, as for the ops CLI. The target user''s name and email are kept in the detail, so the row stays readable after the user is gone. Callers gate the action themselves.';

grant execute on function app_private.audit_admin(app_public.audit_action, text, text, text, jsonb, text) to ":DB_ROLE_USER";


create or replace function app_public.audit_admin_detail_user(d app_public.audit_admin_detail)
returns app_public.user_profile stable
begin atomic
  select up.* from app_public.user_profile up
  join app_public.audit_log al on al.id = d.audit_id
  where up.id = al.user_id;
end;

comment on function app_public.audit_admin_detail_user(app_public.audit_admin_detail) is 'The user who performed this action. Null for the ops CLI.';

grant execute on function app_public.audit_admin_detail_user(app_public.audit_admin_detail) to ":DB_ROLE_USER";


-- Attributed to the consenting user (the auth server has no session);
-- cascaded deletes are covered by USER_DELETED / OAUTH_CLIENT_DELETED.
create or replace function app_private.tg__audit_oauth_consent() returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_row record;
begin
  if TG_OP = 'DELETE' then v_row := OLD; else v_row := NEW; end if;

  if v_row."userId" is null then return v_row; end if;

  if TG_OP = 'DELETE' and (
    not exists (select 1 from app_auth."user" u where u.id = OLD."userId")
    or not exists (select 1 from app_auth."oauthClient" c where c."clientId" = OLD."clientId")
  ) then
    return OLD;
  end if;

  if TG_OP = 'UPDATE' and NEW.scopes is not distinct from OLD.scopes then return NEW; end if;

  perform app_private.audit_admin(
    case when TG_OP = 'DELETE' then 'OAUTH_CONSENT_REVOKED' else 'OAUTH_CONSENT_GRANTED' end::app_public.audit_action,
    v_row."userId", v_row."clientId", null::text,
    jsonb_strip_nulls(jsonb_build_object(
      'scopes', v_row.scopes,
      'previousScopes', case when TG_OP = 'UPDATE' then OLD.scopes end
    )),
    v_row."userId"
  );

  return v_row;
end;
$$;

comment on function app_private.tg__audit_oauth_consent() is 'Records a user granting, widening or revoking an application''s access.';
