import { NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as Y from 'yjs'

import type { CollabContext } from '#hocuspocus/context.js'

import { graphql } from '#gql/gql.js'
import { storeDocumentState } from '#hocuspocus/persistence.js'

import { openOwnerClient } from '../helpers/pg-session.js'
import {
  createTestUser,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  serviceBearerHeaders,
  setup,
} from '../helpers/utils.js'

setup()

const VariantReferencesQuery = graphql(`
  query VariantReferences($variantId: UUID!) {
    documentVariant(rowId: $variantId) {
      references(condition: { inDraft: true }) {
        nodes {
          __typename
          ... on AssetReference {
            asset {
              rowId
            }
          }
          ... on SymbolReference {
            document {
              rowId
            }
          }
          ... on DocumentLinkReference {
            document {
              rowId
            }
          }
        }
      }
    }
  }
`)

const DocumentLocationQuery = graphql(`
  query DocumentLocation($documentId: UUID!) {
    document(rowId: $documentId) {
      location {
        tree
        nodeRowId
        name
        slugPath
      }
    }
  }
`)

const VariantsPublishingAssetsQuery = graphql(`
  query VariantsPublishingAssets($assetIds: [UUID!]!) {
    variantsPublishingAssets(pAssetIds: $assetIds) {
      nodes {
        rowId
        affectedSlugPaths
        affectedSymbolId
      }
    }
  }
`)

function addNode(ydoc: Y.Doc, id: string, entries: Record<string, unknown>) {
  const structure = new Y.Map<string>()
  structure.set('parentKey', 'root')
  structure.set('orderIndex', id)
  ydoc.getMap<Y.Map<string>>('structure').set(id, structure)

  const node = new Y.Map<unknown>()
  for (const [key, value] of Object.entries(entries)) node.set(key, value)
  node.set('meta', new Y.Map<string>())
  ydoc.getMap<Y.Map<unknown>>('values').set(id, node)
}

function propsOf(entries: Record<string, unknown>) {
  const props = new Y.Map<unknown>()
  for (const [key, value] of Object.entries(entries)) props.set(key, value)
  return props
}

describe('DocumentVariant.references', () => {
  const documentIds: string[] = []
  const assetIds: string[] = []
  let context: CollabContext
  let headers: Headers

  beforeAll(async () => {
    const user = await createTestUser('variant-refs@test.com')
    headers = (await loginTestUser(user.id)).headers
    context = {
      userId: user.id,
      email: 'variant-refs@test.com',
      name: 'Refs',
      role: 'user',
      permissions: ['content_read', 'content_write'],
      clientId: null,
    }
  })

  afterAll(async () => {
    await using owner = await openOwnerClient()
    await owner.client.query(
      `delete from app_public.document where id = any($1::uuid[])`,
      [documentIds],
    )
    await owner.client.query(
      `delete from app_public.asset where id = any($1::uuid[])`,
      [assetIds],
    )
  })

  async function insertDocument() {
    await using owner = await openOwnerClient()
    const { rows } = await owner.client.query<{ id: string }>(
      `insert into app_public.document default values returning id`,
    )
    documentIds.push(rows[0]!.id)
    return rows[0]!.id
  }

  async function insertAsset() {
    const id = crypto.randomUUID()
    await using owner = await openOwnerClient()
    await owner.client.query(
      `insert into app_public.asset (id, storage_key, content_type, category, original_filename)
       values ($1, $2, 'image/png', 'image', 'ref.png')`,
      [id, `test/${id}.png`],
    )
    assetIds.push(id)
    return id
  }

  async function references(variantId: string) {
    const result = await runAuthenticatedGraphQLQuery(
      VariantReferencesQuery,
      headers,
      { variantId },
    )
    const nodes = result.data?.documentVariant?.references.nodes ?? []
    return nodes
      .map((node) =>
        node?.__typename === 'AssetReference'
          ? `${node.__typename}:${node.asset?.rowId}`
          : `${node?.__typename}:${node && 'document' in node ? node.document?.rowId : undefined}`,
      )
      .toSorted()
  }

  test('a store indexes field, metadata, link and symbol markers as typed references and skips dangling ids', async () => {
    const [pageId, symbolId, linkedId, fieldAsset, metaAsset] =
      await Promise.all([
        insertDocument(),
        insertDocument(),
        insertDocument(),
        insertAsset(),
        insertAsset(),
      ])
    {
      await using owner = await openOwnerClient()
      await owner.client.query(
        `insert into app_public.document_variant (id, document_id, display_name, data)
         values ($1, $1, 'Main', ''::bytea)`,
        [pageId],
      )
    }

    const ydoc = new Y.Doc()
    addNode(ydoc, 'card', {
      type: 'Card',
      props: propsOf({
        image: { $asset: true, id: fieldAsset, kind: 'image' },
        missing: { $asset: true, id: crypto.randomUUID(), kind: 'image' },
        href: { $link: true, id: linkedId, slugPath: 'linked' },
      }),
    })
    addNode(ydoc, 'symbol', {
      type: NODE_TYPE_SYMBOL_REF,
      symbolId,
      props: new Y.Map(),
    })
    ydoc.getMap<unknown>('meta').set('fields', {
      ogImage: { $asset: true, id: metaAsset, kind: 'image' },
    })

    await storeDocumentState(
      getDbPool(),
      pageId,
      Buffer.from(Y.encodeStateAsUpdate(ydoc)),
      context,
    )

    expect(await references(pageId)).toEqual(
      [
        `AssetReference:${fieldAsset}`,
        `AssetReference:${metaAsset}`,
        `DocumentLinkReference:${linkedId}`,
        `SymbolReference:${symbolId}`,
      ].toSorted(),
    )

    {
      await using owner = await openOwnerClient()
      await owner.client.query(`delete from app_public.asset where id = $1`, [
        fieldAsset,
      ])
    }
    expect(await references(pageId)).not.toContain(
      `AssetReference:${fieldAsset}`,
    )
  })

  test('Document.location names the tree node that holds the document', async () => {
    const documentId = await insertDocument()
    const nodeId = crypto.randomUUID()
    await using owner = await openOwnerClient()
    await owner.client.query(
      `insert into app_public.symbol_tree (id, document_id, path, slug, slug_path, name, node_type)
       values ($1, $2, $3, 'located', 'located', 'Located', 'symbol')`,
      [nodeId, documentId, `n${nodeId.replaceAll('-', '_')}`],
    )

    const result = await runAuthenticatedGraphQLQuery(
      DocumentLocationQuery,
      headers,
      { documentId },
    )

    expect(result.data?.document?.location).toEqual({
      tree: 'symbol',
      nodeRowId: nodeId,
      name: 'Located',
      slugPath: 'located',
    })
    await owner.client.query(
      `delete from app_public.symbol_tree where id = $1`,
      [nodeId],
    )
  })

  test('a machine token resolves the variants publishing an asset, never the ones only drafting it', async () => {
    const [pageId, draftAsset, publishedAsset] = await Promise.all([
      insertDocument(),
      insertAsset(),
      insertAsset(),
    ])
    {
      await using owner = await openOwnerClient()
      await owner.client.query(
        `insert into app_public.document_variant (id, document_id, display_name, data, status, published_data)
         values ($1, $1, 'Main', ''::bytea, 'published', '{"root":[]}')`,
        [pageId],
      )
      await owner.client.query(
        `insert into app_public.content_ref (variant_id, kind, asset_id, in_draft, in_published)
         values ($1, 'asset', $2, true, false), ($1, 'asset', $3, true, true)`,
        [pageId, draftAsset, publishedAsset],
      )
    }
    const machine = await serviceBearerHeaders()
    const publishing = async (assetIds: string[]) => {
      const result = await runAuthenticatedGraphQLQuery(
        VariantsPublishingAssetsQuery,
        machine,
        { assetIds },
      )
      expect(result.errors).toBeUndefined()
      return result.data?.variantsPublishingAssets?.nodes.map(
        (node) => node?.rowId,
      )
    }

    expect(await publishing([draftAsset])).toEqual([])
    expect(await publishing([draftAsset, publishedAsset])).toEqual([pageId])
  })
})
