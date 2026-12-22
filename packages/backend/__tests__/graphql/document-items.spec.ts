import { scopesForPermissions } from '@rblocks/core/auth-actions'
import { afterAll, beforeAll, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  documentIds,
  publishSeeded,
  seedPages,
  type SeededNode,
} from '../helpers/document-reads.js'
import { asOwner } from '../helpers/pg-session.js'
import { committed } from '../helpers/races.js'
import {
  errorCode,
  runAuthenticatedGraphQLQuery,
  serviceBearerHeaders,
  setup,
} from '../helpers/utils.js'

setup()

const ItemsQuery = graphql(`
  query DocumentItemsWithAncestors(
    $filter: JSON
    $context: DocumentVariantContextInput
  ) {
    documentItemsList(pPublished: true, pFilter: $filter, pContext: $context) {
      name
      treePath
      variant {
        displayName
      }
      ancestorsList {
        name
        variant {
          displayName
        }
      }
    }
  }
`)

const BatchQuery = graphql(`
  query DocumentItemsBatch($queries: [DocumentItemsRead!]!) {
    documentItemsBatch(queries: $queries, published: true) {
      items {
        name
        variant {
          displayName
        }
      }
    }
  }
`)

const DraftBatchQuery = graphql(`
  query DocumentItemsDraftBatch($queries: [DocumentItemsRead!]!) {
    documentItemsBatch(queries: $queries) {
      items {
        name
      }
    }
  }
`)

const LATER = new Date(Date.now() + 2 * 86_400_000).toISOString()

let nodes: ReadonlyMap<string, SeededNode>
const id = (key: string) => nodes.get(key)!.id!

beforeAll(async () => {
  nodes = await committed(async (client) => {
    const seeded = await seedPages(client, [
      { key: 'section', folder: true },
      { key: 'about', parent: 'section' },
      { key: 'team', parent: 'about' },
      { key: 'alice', parent: 'team' },
    ])
    const of = (key: string) => seeded.get(key)!.id
    await asOwner(client, () =>
      client.query(
        `update app_public.document_variant set end_at = now() + interval '1 day' where document_id = $1`,
        [of('about')],
      ),
    )
    const { rows } = await client.query<{ id: string }>(
      `select id from app_public.create_document_variant($1, 'Spring')`,
      [of('team')],
    )
    await asOwner(client, () =>
      client.query(
        `update app_public.document_variant set start_at = now() + interval '1 day' where id = $1`,
        [rows[0]!.id],
      ),
    )
    await publishSeeded(client, seeded)
    return seeded
  })
})

afterAll(async () => {
  const pool = getDbPool()
  await pool.query(`delete from app_public.published_tree where id = $1`, [
    nodes.get('root')!.nodeId,
  ])
  await pool.query(`delete from app_public.document_tree where id = $1`, [
    nodes.get('root')!.nodeId,
  ])
  await pool.query(
    `delete from app_public.document where id = any ($1::uuid[])`,
    [documentIds(nodes)],
  )
})

test('ancestors skip folders and show the variants the item context picks', async () => {
  const headers = await serviceBearerHeaders()
  const read = (context: { at: string } | null) =>
    runAuthenticatedGraphQLQuery(ItemsQuery, headers, {
      filter: { $id: id('alice') },
      context,
    })

  const now = await read(null)
  const later = await read({ at: LATER })

  expect(now.errors).toBeUndefined()
  expect(now.data?.documentItemsList).toEqual([
    {
      name: 'alice',
      treePath: [id('about'), id('team'), id('alice')],
      variant: { displayName: 'Default' },
      ancestorsList: [
        { name: 'about', variant: { displayName: 'Default' } },
        { name: 'team', variant: { displayName: 'Default' } },
      ],
    },
  ])
  expect(later.data?.documentItemsList?.[0]?.ancestorsList).toEqual([
    { name: 'team', variant: { displayName: 'Spring' } },
  ])
})

test('a batch reads each query with its own context, in query order, up to 100', async () => {
  const headers = await serviceBearerHeaders()
  const team = { filter: { $id: id('team') } }

  const read = await runAuthenticatedGraphQLQuery(BatchQuery, headers, {
    queries: [{ ...team, context: { at: LATER } }, team],
  })
  const tooMany = await runAuthenticatedGraphQLQuery(BatchQuery, headers, {
    queries: Array.from({ length: 101 }, () => team),
  })

  expect(read.errors).toBeUndefined()
  expect(read.data?.documentItemsBatch).toEqual([
    { items: [{ name: 'team', variant: { displayName: 'Spring' } }] },
    { items: [{ name: 'team', variant: { displayName: 'Default' } }] },
  ])
  expect(errorCode(tooMany.errors)).toBe('CONTENT_REQUEST_INVALID')
})

test('a batch without published reads drafts', async () => {
  const headers = await serviceBearerHeaders(
    scopesForPermissions(['content_read']),
  )

  const read = await runAuthenticatedGraphQLQuery(DraftBatchQuery, headers, {
    queries: [{ filter: { $id: id('team') } }],
  })

  expect(read.errors).toBeUndefined()
  expect(read.data?.documentItemsBatch).toEqual([{ items: [{ name: 'team' }] }])
})
