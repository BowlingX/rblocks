import { encodeBlankDocBase64 } from '@rblocks/core/internal/cms/encode-doc.js'

import { permissionsForRole } from '#lib/permissions.js'
import { withActor } from '#lib/pg-actor.js'
import { pool } from '#pg/pool.js'

const SEED_SQL = String.raw`
create function pg_temp.key(i int) returns text language sql immutable as $$
  select case
    when i < 62 then 'a' || substr(d, i + 1, 1)
    else 'b' || substr(d, i / 62 + 1, 1) || substr(d, i % 62 + 1, 1)
  end
  from (select '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'::text as d) t
$$;

create function pg_temp.doc(p_type text) returns uuid language plpgsql as $$
declare
  v_id uuid := uuidv7();
begin
  perform app_public.create_document_with_content(
    v_id, decode(current_setting('seed.blank_' || p_type), 'base64')
  );
  return v_id;
end;
$$;

create function pg_temp.page(p_parent uuid, p_slug text, p_order int, p_name text)
returns uuid language plpgsql as $$
declare
  v_doc uuid := pg_temp.doc('page');
  v_node uuid;
begin
  v_node := app_private.add_document_node_impl(
    p_parent, p_slug, 'document', v_doc, pg_temp.key(p_order), p_name, 'page', null
  );
  if p_order % 5 = 0 then
    perform app_public.create_document_variant(v_doc, 'Summer', null, null, null, 'a1');
    perform app_public.create_document_variant(v_doc, 'Winter', null, null, null, 'a2');
  end if;
  return v_node;
end;
$$;

do $$
declare
  v_folder uuid;
  v_section uuid;
  v_child uuid;
  v_first uuid;
begin
  if exists (select 1 from app_public.document_tree where parent_id is null and name = 'Region 1') then
    raise exception 'The large tree is already seeded';
  end if;

  if not exists (select 1 from app_public.document_tree where parent_id is null and slug = '') then
    perform pg_temp.page(null, '', 0, 'Home');
  end if;

  for f in 1..20 loop
    v_folder := app_private.add_document_node_impl(
      null, null, 'folder', null, pg_temp.key(f), 'Region ' || f, null, null
    );
    for s in 1..10 loop
      v_section := pg_temp.page(v_folder, 'region-' || f || '-section-' || s, s, 'Section ' || f || '.' || s);
      for c in 1..40 loop
        v_child := pg_temp.page(v_section, 'page-' || c, c, 'Page ' || f || '.' || s || '.' || c);
        if c = 1 then v_first := v_child; end if;
      end loop;
      for g in 1..9 loop
        perform pg_temp.page(v_first, 'detail-' || g, g, 'Detail ' || f || '.' || s || '.1.' || g);
      end loop;
    end loop;
  end loop;

  for f in 1..10 loop
    v_folder := app_private.add_tree_node_impl(
      'app_public.symbol_tree', null, 'seed-symbols-' || f, null, pg_temp.key(f), 'folder', 'Seed symbols ' || f
    );
    for s in 1..30 loop
      perform app_private.add_tree_node_impl(
        'app_public.symbol_tree', v_folder, 'symbol-' || s, pg_temp.doc('symbol'),
        pg_temp.key(s), 'symbol', 'Symbol ' || f || '.' || s
      );
    end loop;
  end loop;

  for f in 1..5 loop
    v_folder := app_private.add_tree_node_impl(
      'app_public.template_tree', null, 'seed-templates-' || f, null, pg_temp.key(f), 'folder', 'Seed templates ' || f
    );
    for t in 1..10 loop
      perform app_private.add_tree_node_impl(
        'app_public.template_tree', v_folder, 'template-' || t, pg_temp.doc('page'),
        pg_temp.key(t), 'template', 'Template ' || f || '.' || t
      );
    end loop;
  end loop;
end;
$$;

delete from app_public.publish_operation where created_at = now();
delete from app_public.publish p
where p.status = 'draft' and p.created_at = now()
  and not exists (select 1 from app_public.publish_operation o where o.publish_id = p.id);
`

try {
  const { rows } = await pool.query<{ id: string }>(
    `select id from app_auth."user" where role = 'admin' order by "createdAt" limit 1`,
  )
  if (!rows[0]) throw new Error('No admin user; run fixtures:import first')
  await withActor(
    pool,
    { userId: rows[0].id, clientId: null },
    async (client) => {
      await client.query(
        `select set_config('jwt.claims.permissions', $1, true),
              set_config('seed.blank_page', $2, true),
              set_config('seed.blank_symbol', $3, true)`,
        [
          permissionsForRole('admin').join(' '),
          encodeBlankDocBase64('page'),
          encodeBlankDocBase64('symbol'),
        ],
      )
      await client.query(SEED_SQL)
    },
  )
  await pool.query(
    'analyze app_public.document_tree, app_public.document_variant, app_public.symbol_tree, app_public.template_tree',
  )
  console.log('Seeded 10k pages, 300 symbols and 50 templates')
} finally {
  await pool.end()
}
