import type { PoolClient } from 'pg'

import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'

import { addAssetNode } from '../helpers/asset-tree.js'
import { becomeUser, withRootDb } from '../helpers/pg-session.js'

interface SearchAssetSeed {
  filename?: string
  altText?: string | null
  tags?: string[]
}

async function seedSearchAsset(
  client: PoolClient,
  seed: SearchAssetSeed = {},
): Promise<string> {
  const id = randomUUID()
  await client.query(
    `insert into app_public.asset
       (id, state, storage_key, content_type, category, original_filename, size_bytes, alt_text, tags)
     values ($1, 'ready', $2, 'image/png', 'image', $3, 100, $4, $5)`,
    [
      id,
      `test/${id}.png`,
      seed.filename ?? 'file',
      seed.altText ?? null,
      seed.tags ?? [],
    ],
  )
  return id
}

async function searchTextOf(
  client: PoolClient,
  assetId: string,
): Promise<string> {
  const { rows } = await client.query<{ text: string }>(
    `select search_text::text as text from app_public.asset where id = $1`,
    [assetId],
  )
  return rows[0]!.text
}

async function assetMatches(
  client: PoolClient,
  assetId: string,
  term: string,
): Promise<boolean> {
  const { rows } = await client.query<{ matched: boolean }>(
    `select search_text @@ app_private.prefix_search_query($2) as matched
     from app_public.asset where id = $1`,
    [assetId, term],
  )
  return rows[0]!.matched
}

describe('asset.search_text trigger', () => {
  test('insert populates the vector from filename, tags and alt text', () =>
    withRootDb(async (client) => {
      const assetId = await seedSearchAsset(client, {
        filename: 'campaign',
        altText: 'sunset over the beach',
        tags: ['marketing', 'launch'],
      })

      const text = await searchTextOf(client, assetId)
      expect(text).toMatch(/'campaign':\d+C/u)
      expect(text).toMatch(/'marketing':\d+B/u)
      expect(text).toMatch(/'launch':\d+B/u)
      expect(text).toMatch(/'sunset':\d+(?:\s|$)/u)
      expect(text).toMatch(/'beach':\d+(?:\s|$)/u)
    }))

  test('updates of searchable columns recompute the vector', () =>
    withRootDb(async (client) => {
      const assetId = await seedSearchAsset(client, { filename: 'briefing' })

      await client.query(
        `update app_public.asset set original_filename = 'keynote' where id = $1`,
        [assetId],
      )
      let text = await searchTextOf(client, assetId)
      expect(text).toMatch(/'keynote':\d+C/u)
      expect(text).not.toContain("'briefing'")

      await client.query(
        `update app_public.asset set alt_text = 'harbor at dawn' where id = $1`,
        [assetId],
      )
      text = await searchTextOf(client, assetId)
      expect(text).toMatch(/'harbor':\d+(?:\s|$)/u)

      await client.query(
        `update app_public.asset set tags = array['press'] where id = $1`,
        [assetId],
      )
      text = await searchTextOf(client, assetId)
      expect(text).toMatch(/'press':\d+B/u)
    }))

  test('updates of unrelated columns leave the vector untouched', () =>
    withRootDb(async (client) => {
      const assetId = await seedSearchAsset(client, {
        filename: 'stable',
        tags: ['fixed'],
      })
      const before = await searchTextOf(client, assetId)

      await client.query(
        `update app_public.asset set width = 640, height = 480 where id = $1`,
        [assetId],
      )

      expect(await searchTextOf(client, assetId)).toBe(before)
    }))
})

describe('asset_tree search sync', () => {
  test('node create, rename and delete flow into the linked asset vector', () =>
    withRootDb(async (client) => {
      const assetId = await seedSearchAsset(client)
      await becomeUser(client)

      expect(await assetMatches(client, assetId, 'banner')).toBe(false)

      const nodeId = await addAssetNode(client, {
        slug: 'brochure.png',
        assetId,
        name: 'Hero Banner',
      })
      expect(await assetMatches(client, assetId, 'hero banner')).toBe(true)
      expect(await assetMatches(client, assetId, 'brochure')).toBe(true)
      expect(await searchTextOf(client, assetId)).toMatch(/'banner':\d+A/u)

      await client.query(
        `select app_public.rename_asset_node_name($1, 'Sunset Glow')`,
        [nodeId],
      )
      expect(await assetMatches(client, assetId, 'banner')).toBe(false)
      expect(await assetMatches(client, assetId, 'sunset')).toBe(true)

      await client.query(
        `select app_public.rename_asset_node_slug($1, 'coastline.png')`,
        [nodeId],
      )
      expect(await assetMatches(client, assetId, 'coastline')).toBe(true)
      expect(await assetMatches(client, assetId, 'brochure')).toBe(false)

      await client.query(`select app_public.delete_asset_node($1)`, [nodeId])
      expect(await assetMatches(client, assetId, 'sunset')).toBe(false)
      expect(await assetMatches(client, assetId, 'coastline')).toBe(false)
      expect(await assetMatches(client, assetId, 'file')).toBe(true)
    }))

  test('an asset referenced by two nodes aggregates both names', () =>
    withRootDb(async (client) => {
      const assetId = await seedSearchAsset(client)
      await becomeUser(client)

      await addAssetNode(client, {
        slug: 'winter-ref.png',
        assetId,
        name: 'Winter Catalog',
      })
      const secondId = await addAssetNode(client, {
        slug: 'alpine-ref.png',
        assetId,
        name: 'Alpine Poster',
      })

      expect(await assetMatches(client, assetId, 'winter')).toBe(true)
      expect(await assetMatches(client, assetId, 'alpine')).toBe(true)

      await client.query(`select app_public.delete_asset_node($1)`, [secondId])
      expect(await assetMatches(client, assetId, 'alpine')).toBe(false)
      expect(await assetMatches(client, assetId, 'winter')).toBe(true)
    }))
})

describe('prefix_search_query', () => {
  test('builds a prefix AND query from the tokenized input', () =>
    withRootDb(async (client) => {
      const { rows } = await client.query<{ q: string }>(
        `select app_private.prefix_search_query('hero im')::text as q`,
      )
      expect(rows[0]!.q).toBe("'hero':* & 'im':*")

      const match = await client.query<{ m: boolean }>(
        `select to_tsvector('simple', 'hero image')
           @@ app_private.prefix_search_query('hero im') as m`,
      )
      expect(match.rows[0]!.m).toBe(true)

      const miss = await client.query<{ m: boolean }>(
        `select to_tsvector('simple', 'hero image')
           @@ app_private.prefix_search_query('hero imx') as m`,
      )
      expect(miss.rows[0]!.m).toBe(false)
    }))

  test('reads a bounded part of a long input, each term once', () =>
    withRootDb(async (client) => {
      const terms = Array.from({ length: 40 }, (_, index) => `t${index}`)
      const { rows } = await client.query<{ terms: number; repeated: string }>(
        `select numnode(app_private.prefix_search_query($1)) as terms,
                app_private.prefix_search_query('hero hero hero')::text as repeated`,
        [terms.join(' ')],
      )
      expect(rows).toEqual([{ terms: 31, repeated: "'hero':*" }])
    }))

  test('treats tsquery syntax in the input as plain tokens', () =>
    withRootDb(async (client) => {
      const inputs = [
        "hero's",
        'hero & image',
        'image:*',
        '(hero',
        'hero | image',
      ]
      const results = await client.query<{ q: string | null }>(
        `select app_private.prefix_search_query(input)::text as q
         from unnest($1::text[]) as input`,
        [inputs],
      )
      expect(results.rows).toHaveLength(inputs.length)
      for (const row of results.rows) {
        expect(row.q).not.toBeNull()
      }

      const { rows } = await client.query<{ m: boolean }>(
        `select to_tsvector('simple', 'hero image')
           @@ app_private.prefix_search_query('hero & (image:*)') as m`,
      )
      expect(rows[0]!.m).toBe(true)
    }))

  test('matches a separator-joined filename by any of its parts', () =>
    withRootDb(async (client) => {
      const assetId = await seedSearchAsset(client, {
        filename: 'hero-4-elounda-crete.jpg',
      })

      for (const term of [
        'hero',
        'hero-4',
        'crete',
        'elounda',
        'hero-4-elounda-crete.jpg',
        'crete jpg',
      ]) {
        expect(await assetMatches(client, assetId, term)).toBe(true)
      }
      for (const term of ['hero-5', 'santorini']) {
        expect(await assetMatches(client, assetId, term)).toBe(false)
      }
    }))

  test('still matches text indexed without normalization', () =>
    withRootDb(async (client) => {
      const { rows } = await client.query<{ m: boolean }>(
        `select to_tsvector('simple', 'see example.com for more')
           @@ app_private.prefix_search_query('example.com') as m`,
      )
      expect(rows[0]!.m).toBe(true)
    }))

  test('returns null when the input has no lexemes', () =>
    withRootDb(async (client) => {
      const { rows } = await client.query<{
        empty: boolean
        blank: boolean
        punctuation: boolean
      }>(
        `select app_private.prefix_search_query('') is null as empty,
                app_private.prefix_search_query('   ') is null as blank,
                app_private.prefix_search_query('&&& :::') is null as punctuation`,
      )
      expect(rows[0]).toEqual({ empty: true, blank: true, punctuation: true })
    }))
})
