import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { submitAndApplyDraft, withPublisher } from '../helpers/publish.js'
import { createDocumentWithContent } from '../helpers/tree.js'

async function addSymbolNode(
  client: PoolClient,
  parentId: string | null,
  slug: string,
  documentId: string | null = null,
) {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.add_symbol_node($1, $2, $3, $4)`,
    [parentId, slug, documentId ? 'symbol' : 'folder', documentId],
  )
  return rows[0]!.id
}

async function liveSymbolAt(client: PoolClient, slugPath: string) {
  const { rows } = await client.query<{ id: string | null }>(
    `select (app_public.resolve_published_symbol_path($1)).id`,
    [slugPath],
  )
  return rows[0]?.id ?? null
}

async function renameSlug(client: PoolClient, id: string, slug: string) {
  await client.query(`select app_public.rename_symbol_node_slug($1, $2)`, [
    id,
    slug,
  ])
}

async function symbolSlugPaths(client: PoolClient, publishId: string) {
  const { rows } = await client.query<{ symbol_slug_paths: string[] | null }>(
    `select t.symbol_slug_paths from app_public.publish p
     cross join app_public.publish_affected_targets(p) t where p.id = $1`,
    [publishId],
  )
  return rows[0]?.symbol_slug_paths
}

async function isLive(client: PoolClient, id: string) {
  const { rowCount } = await client.query(
    `select from app_public.published_symbol_tree where id = $1`,
    [id],
  )
  return rowCount === 1
}

async function deleteSymbol(client: PoolClient, id: string) {
  await client.query(`select app_public.delete_symbol_node($1)`, [id])
}

async function publishedHeader(client: PoolClient) {
  const folder = await addSymbolNode(client, null, 'nav')
  const documentId = await createDocumentWithContent(client, 'header')
  const symbol = await addSymbolNode(client, folder, 'header', documentId)
  await submitAndApplyDraft(client)
  return { folder, symbol }
}

describe('published symbol routing', () => {
  test('a draft rename leaves the live slug resolving until it is published', () =>
    withPublisher(async (client) => {
      const { symbol } = await publishedHeader(client)
      expect(await liveSymbolAt(client, 'nav/header')).toBe(symbol)

      await renameSlug(client, symbol, 'top')
      expect(await liveSymbolAt(client, 'nav/header')).toBe(symbol)
      expect(await liveSymbolAt(client, 'nav/top')).toBeNull()

      const { publishId } = await submitAndApplyDraft(client)
      expect(await liveSymbolAt(client, 'nav/top')).toBe(symbol)
      expect(await liveSymbolAt(client, 'nav/header')).toBeNull()
      expect(await symbolSlugPaths(client, publishId)).toEqual([
        'nav/header',
        'nav/top',
      ])
    }))

  test('a published folder rename moves every symbol below it', () =>
    withPublisher(async (client) => {
      const { folder, symbol } = await publishedHeader(client)

      await renameSlug(client, folder, 'menu')
      const { publishId } = await submitAndApplyDraft(client)

      expect(await liveSymbolAt(client, 'menu/header')).toBe(symbol)
      expect(await symbolSlugPaths(client, publishId)).toEqual([
        'menu/header',
        'nav/header',
      ])
    }))

  test('a draft delete keeps the symbol live until it is published', () =>
    withPublisher(async (client) => {
      const { symbol } = await publishedHeader(client)

      await deleteSymbol(client, symbol)
      expect(await liveSymbolAt(client, 'nav/header')).toBe(symbol)

      await submitAndApplyDraft(client)
      expect(await liveSymbolAt(client, 'nav/header')).toBeNull()
    }))

  test('deleting a folder published ahead of its own add unpublishes it', () =>
    withPublisher(async (client) => {
      const folder = await addSymbolNode(client, null, 'nav')
      const documentId = await createDocumentWithContent(client, 'header')
      await addSymbolNode(client, folder, 'header', documentId)
      const { rows } = await client.query<{ id: string }>(
        `select id from app_public.publish_operation
         where target_id = $1 and operation = 'add'`,
        [folder],
      )
      await submitAndApplyDraft(client, { excludeOpIds: [rows[0]!.id] })
      expect(await isLive(client, folder)).toBe(true)

      await deleteSymbol(client, folder)
      await submitAndApplyDraft(client)
      expect(await isLive(client, folder)).toBe(false)
    }))

  test('deleting a restored live symbol unpublishes it', () =>
    withPublisher(async (client) => {
      const { symbol } = await publishedHeader(client)

      await deleteSymbol(client, symbol)
      await client.query(`select app_public.restore_deleted_symbol_node($1)`, [
        symbol,
      ])
      await deleteSymbol(client, symbol)
      await submitAndApplyDraft(client)
      expect(await isLive(client, symbol)).toBe(false)
    }))
})
