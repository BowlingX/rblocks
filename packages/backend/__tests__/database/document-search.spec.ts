import type { PoolClient } from 'pg'

import { field } from '@rblocks/core/schema'
import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import * as z from 'zod'

import { syncIndexSpec } from '../helpers/index-spec.js'
import { becomeUser, withOwner, withRootDb } from '../helpers/pg-session.js'
import { createDocumentWithContent } from '../helpers/tree.js'

const searchSources = {
  components: { text: { props: z.object({ body: field.string() }) } },
  documents: {
    page: {
      meta: z.object({ title: field.string(), noIndex: field.boolean() }),
    },
  },
}

function textContent(body: string) {
  return { root: [{ id: 'n1', type: 'text', props: { body }, children: [] }] }
}

async function becomeSearchingUser(client: PoolClient) {
  await becomeUser(client)
  await syncIndexSpec(client, searchSources)
}

interface PageSeed {
  slug: string
  name?: string
  type?: string | null
  parentId?: string | null
  orderIndex?: string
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
    `select id from app_public.add_tree_node($1, $2, $3, $6, $4, $5, 'document')`,
    [
      seed.parentId ?? null,
      seed.slug,
      documentId,
      seed.name ?? '',
      seed.type ?? null,
      seed.orderIndex ?? null,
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
      await becomeSearchingUser(client)
      await seedPage(client, { slug: 'pricing-page', name: 'Pricing' })
      await seedPage(client, {
        slug: 'unrelated',
        name: 'Unrelated',
        content: textContent('our pricing is simple'),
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
      await becomeSearchingUser(client)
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

  test('lists pages in tree order for a blank query', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      const about = await seedPage(client, { slug: 'about', type: 'page' })
      await seedPage(client, { slug: 'blog', type: 'post', orderIndex: 'a1' })
      await seedPage(client, {
        slug: 'team',
        type: 'post',
        parentId: about.rowId,
      })

      expect(await findDocuments(client, '')).toEqual(['about', 'team', 'blog'])
      expect(await findDocuments(client, '   ', ['post'])).toEqual([
        'team',
        'blog',
      ])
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

  test('tracks an edit to the draft cache', async () => {
    await withRootDb(async (client) => {
      await becomeSearchingUser(client)
      const { documentId } = await seedPage(client, {
        slug: 'evolving',
        name: 'Evolving',
      })

      expect(await findDocuments(client, 'kryptonite')).toEqual([])

      await client.query(
        `update app_public.document_variant
           set current_content = $2::jsonb
         where id = app_private.baseline_variant_id($1)`,
        [documentId, JSON.stringify(textContent('kryptonite'))],
      )

      expect(await findDocuments(client, 'kryptonite')).toEqual(['evolving'])
    })
  })

  test('matches content that exists only in a non-baseline variant', async () => {
    await withRootDb(async (client) => {
      await becomeSearchingUser(client)
      const { documentId } = await seedPage(client, {
        slug: 'landing',
        name: 'Landing',
      })

      await seedVariant(
        client,
        documentId,
        'Christmas',
        textContent('gingerbread'),
      )

      expect(await findDocuments(client, 'gingerbread')).toEqual(['landing'])
    })
  })

  test('returns one row for a document matching in several variants', async () => {
    await withRootDb(async (client) => {
      await becomeSearchingUser(client)
      const { documentId } = await seedPage(client, {
        slug: 'seasonal',
        name: 'Seasonal',
        content: textContent('gingerbread'),
      })

      await seedVariant(
        client,
        documentId,
        'Christmas',
        textContent('gingerbread'),
      )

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

describe('document search spec', () => {
  const hero = z.object({
    title: field.string(),
    href: field.url(),
    kind: field.enum({ options: ['wide', 'narrow'] }),
    body: field.richtext(),
    cta: field.discriminatedUnion('variant', [
      z.object({ variant: z.literal('link'), label: field.string() }),
      z.object({ variant: z.literal('none') }),
    ]),
  })

  test('indexes the searchable props of every node and nothing else', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      await syncIndexSpec(client, {
        components: { ...searchSources.components, hero: { props: hero } },
      })
      await seedPage(client, {
        slug: 'launch',
        name: 'Launch',
        content: {
          root: [
            {
              id: 'a',
              type: 'hero',
              props: {
                title: 'Aurora',
                href: 'https://zebra.example',
                kind: 'narrow',
                body: {
                  type: 'doc',
                  content: [
                    {
                      type: 'paragraph',
                      content: [{ type: 'text', text: 'Borealis lights' }],
                    },
                  ],
                },
                cta: { variant: 'link', label: 'Glacier' },
              },
              children: textContent('Nested fjord').root,
            },
          ],
        },
      })

      for (const term of ['aurora', 'borealis', 'glacier', 'fjord']) {
        expect(await findDocuments(client, term)).toEqual(['launch'])
      }
      for (const term of ['zebra', 'narrow', 'hero', 'paragraph']) {
        expect(await findDocuments(client, term)).toEqual([])
      }
    })
  })

  test('reindexes stored variants once the spec changes', async () => {
    await withRootDb(async (client) => {
      await becomeUser(client)
      await seedPage(client, {
        slug: 'archive',
        name: 'Archive',
        content: textContent('meridian'),
      })
      expect(await findDocuments(client, 'meridian')).toEqual([])

      expect(await syncIndexSpec(client, searchSources)).toBe(2)
      expect(await syncIndexSpec(client, searchSources)).toBe(0)
      await withOwner(client, () =>
        client.query('select app_private.reindex_documents_batch(null, 1000)'),
      )

      expect(await findDocuments(client, 'meridian')).toEqual(['archive'])
    })
  })
})
