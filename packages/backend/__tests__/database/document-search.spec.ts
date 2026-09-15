import type { PoolClient } from 'pg'

import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { becomeUser, withRootDb } from '../helpers/pg-session.js'
import { createDocumentWithContent } from '../helpers/tree.js'

interface PageSeed {
  slug: string
  name?: string
  type?: string | null
  parentId?: string | null
  metaFields?: Record<string, unknown>
  content?: unknown
}

async function seedPage(
  client: PoolClient,
  seed: PageSeed,
): Promise<{ rowId: string; documentId: string }> {
  const documentId = await createDocumentWithContent(client)
  await setVariantCache(client, documentId, seed)
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.add_tree_node($1, $2, $3, 'a0', $4, $5, 'document')`,
    [
      seed.parentId ?? null,
      seed.slug,
      documentId,
      seed.name ?? '',
      seed.type ?? null,
    ],
  )
  return { rowId: rows[0]!.id, documentId }
}

async function setVariantCache(
  client: PoolClient,
  documentId: string,
  seed: PageSeed,
) {
  if (!seed.metaFields && !seed.content) return
  await client.query(
    `update app_public.document_variant
       set current_metadata = $2::jsonb, current_content = $3::jsonb
     where id = app_private.baseline_variant_id($1)`,
    [
      documentId,
      JSON.stringify({ type: seed.type ?? 'page', fields: seed.metaFields }),
      JSON.stringify(seed.content ?? {}),
    ],
  )
}

async function seedVariant(
  client: PoolClient,
  documentId: string,
  displayName: string,
  content: unknown,
) {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.create_document_variant($1, $2)`,
    [documentId, displayName],
  )
  await client.query(
    `update app_public.document_variant
       set current_content = $2::jsonb
     where id = $1`,
    [rows[0]!.id, JSON.stringify(content)],
  )
  return rows[0]!.id
}

async function findDocuments(
  client: PoolClient,
  query: string,
  types?: string[],
): Promise<string[]> {
  const { rows } = await client.query<{ slug: string }>(
    `select slug from app_public.find_documents($1, $2::text[])`,
    [query, types ?? null],
  )
  return rows.map((r) => r.slug)
}

describe('find_documents', () => {
  test('matches a node name and a slug path, ranking name above content', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      await seedPage(client, { slug: 'pricing-page', name: 'Pricing' })
      await seedPage(client, {
        slug: 'unrelated',
        name: 'Unrelated',
        content: { root: [{ props: { body: 'our pricing is simple' } }] },
      })

      expect(await findDocuments(client, 'pricing')).toEqual([
        'pricing-page',
        'unrelated',
      ])
    })
  })

  test('is prefix matching and requires every term', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      await seedPage(client, { slug: 'about-us', name: 'About Us Today' })

      expect(await findDocuments(client, 'abo')).toEqual(['about-us'])
      expect(await findDocuments(client, 'about tod')).toEqual(['about-us'])
      expect(await findDocuments(client, 'about missing')).toEqual([])
    })
  })

  test('matches metadata fields but not the type carried alongside them', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      // Neither the slug nor the name may contain the type, or the assertion
      // below would pass through the weight-B slug index instead.
      await seedPage(client, {
        slug: 'seo-entry',
        name: 'Plain',
        type: 'page',
        metaFields: { title: 'Sitewide Cornerstone', noIndex: false },
      })

      expect(await findDocuments(client, 'cornerstone')).toEqual(['seo-entry'])
      // `current_metadata.type` is deliberately outside the indexed subtree —
      // indexing it would make every page match a search for its own type.
      expect(await findDocuments(client, 'page')).toEqual([])
    })
  })

  test('restricts to the given document types', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      await seedPage(client, { slug: 'post-one', name: 'Report', type: 'post' })
      await seedPage(client, { slug: 'page-one', name: 'Report', type: 'page' })

      expect(await findDocuments(client, 'report', ['post'])).toEqual([
        'post-one',
      ])
      expect((await findDocuments(client, 'report')).toSorted()).toEqual([
        'page-one',
        'post-one',
      ])
    })
  })

  test('returns nothing for a query that normalizes to zero terms', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      await seedPage(client, { slug: 'anything', name: 'Anything' })

      expect(await findDocuments(client, '')).toEqual([])
      expect(await findDocuments(client, '   ')).toEqual([])
      expect(await findDocuments(client, '&&& :::')).toEqual([])
    })
  })

  test('excludes folders, which carry no document', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      await client.query(
        `select app_public.add_tree_node(null, null, null, 'a0', $1, null, 'folder')`,
        ['Marketing'],
      )
      await seedPage(client, { slug: 'marketing-hub', name: 'Marketing Hub' })

      expect(await findDocuments(client, 'marketing')).toEqual([
        'marketing-hub',
      ])
    })
  })

  test('tracks an edit to the draft cache without a trigger', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      const { documentId } = await seedPage(client, {
        slug: 'evolving',
        name: 'Evolving',
      })

      expect(await findDocuments(client, 'kryptonite')).toEqual([])

      await client.query(
        `update app_public.document_variant
           set current_content = $2::jsonb
         where id = app_private.baseline_variant_id($1)`,
        [documentId, JSON.stringify({ body: 'kryptonite' })],
      )

      expect(await findDocuments(client, 'kryptonite')).toEqual(['evolving'])
    })
  })

  test('matches content that exists only in a non-baseline variant', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      const { documentId } = await seedPage(client, {
        slug: 'landing',
        name: 'Landing',
      })

      await seedVariant(client, documentId, 'Christmas', {
        body: 'gingerbread',
      })

      expect(await findDocuments(client, 'gingerbread')).toEqual(['landing'])
    })
  })

  test('returns one row for a document matching in several variants', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      const { documentId } = await seedPage(client, {
        slug: 'seasonal',
        name: 'Seasonal',
        content: { body: 'gingerbread' },
      })

      await seedVariant(client, documentId, 'Christmas', {
        body: 'gingerbread',
      })

      expect(await findDocuments(client, 'gingerbread')).toEqual(['seasonal'])
    })
  })
})

describe('find_symbols and find_templates', () => {
  test('find_symbols matches symbol node names', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      const symbolId = randomUUID()
      await client.query(
        `select app_public.create_symbol_with_document($1::uuid, ''::bytea, $2, $3, null)`,
        [symbolId, 'Site Footer', 'site-footer'],
      )

      const { rows } = await client.query<{ slug: string }>(
        `select slug from app_public.find_symbols($1)`,
        ['footer'],
      )
      expect(rows.map((r) => r.slug)).toEqual(['site-footer'])
    })
  })

  test('find_templates matches template node names', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      const documentId = await createDocumentWithContent(client)
      await client.query(
        `select app_public.add_template_node(null, $1, 'template', $2::uuid, 'a0', $3)`,
        ['landing-tpl', documentId, 'Landing Template'],
      )

      const { rows } = await client.query<{ slug: string }>(
        `select slug from app_public.find_templates($1)`,
        ['landing'],
      )
      expect(rows.map((r) => r.slug)).toEqual(['landing-tpl'])
    })
  })
})
