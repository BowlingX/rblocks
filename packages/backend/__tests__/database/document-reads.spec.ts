import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { readAsSite, rejectionOf } from '../helpers/collections.js'
import {
  countDocuments,
  documentIds,
  type ItemsRead,
  publishSeeded,
  readDocuments,
  seedPages,
} from '../helpers/document-reads.js'
import { withOwner, withUser } from '../helpers/pg-session.js'

const names = (rows: readonly { name: string }[]) => rows.map((row) => row.name)

async function seedSite(client: PoolClient, publish = true) {
  const nodes = await seedPages(client, [
    { key: 'section', folder: true },
    {
      key: 'about',
      parent: 'section',
      meta: { title: 'About', summary: 'Us' },
    },
    { key: 'team', parent: 'about', type: 'post', meta: { title: 'Team' } },
    { key: 'alice', parent: 'team', type: 'post', meta: { title: 'Alice' } },
    { key: 'contact', meta: { title: 'Contact' } },
  ])
  if (publish) await publishSeeded(client, nodes)
  const id = (key: string) => nodes.get(key)!.id!
  const ids = documentIds(nodes)
  const namesOf = async (read?: ItemsRead) =>
    names(await readDocuments(client, ids, read))
  return { nodes, id, ids, namesOf }
}

describe('document_items', () => {
  test('lists pages in tree order with folders skipped in tree paths and parents', () =>
    withUser(async (client) => {
      const { id, ids } = await seedSite(client)

      const rows = await readDocuments(client, ids)

      expect(names(rows)).toEqual(['about', 'team', 'alice', 'contact'])
      expect(rows[2]!.tree_path).toEqual([id('about'), id('team'), id('alice')])
      expect(rows.map((row) => row.parent_id)).toEqual([
        null,
        id('about'),
        id('team'),
        null,
      ])
    }))

  test('$parent null lists the top level across folders, an id or in the pages directly below', () =>
    withUser(async (client) => {
      const { id, namesOf } = await seedSite(client)

      expect(await namesOf({ filter: { $parent: null } })).toEqual([
        'about',
        'contact',
      ])
      expect(
        await namesOf({
          filter: { $parent: id('about') },
        }),
      ).toEqual(['team'])
      expect(
        await namesOf({
          filter: { $parent: { in: [id('about'), id('team')] } },
        }),
      ).toEqual(['team', 'alice'])
    }))

  test('leaves out a page without a variant at the read date, which still anchors $within', () =>
    withUser(async (client) => {
      const { id, ids, namesOf } = await seedSite(client)
      await withOwner(client, () =>
        client.query(
          `update app_public.document_variant set start_at = now() + interval '1 day' where document_id = $1`,
          [id('team')],
        ),
      )

      const now = await readDocuments(client, ids)
      expect(names(now)).toEqual(['about', 'alice', 'contact'])
      expect(now[1]!.parent_id).toBe(id('team'))
      expect(await namesOf({ filter: { $within: id('team') } })).toEqual([
        'alice',
      ])
      expect(
        await namesOf({
          at: new Date(Date.now() + 2 * 86_400_000),
        }),
      ).toEqual(['about', 'team', 'alice', 'contact'])
    }))

  test('$within and $notWithin take one page or a list', () =>
    withUser(async (client) => {
      const { id, namesOf } = await seedSite(client)

      expect(
        await namesOf({
          filter: { $within: id('about') },
        }),
      ).toEqual(['about', 'team', 'alice'])
      expect(
        await namesOf({
          filter: { $notWithin: id('about') },
        }),
      ).toEqual(['contact'])
      expect(
        await namesOf({
          filter: { $within: [id('team'), id('contact')] },
        }),
      ).toEqual(['team', 'alice', 'contact'])
    }))

  test('$not matches exactly the pages its conditions do not', () =>
    withUser(async (client) => {
      const { id, namesOf } = await seedSite(client)
      const condition = { $parent: id('about') }

      const matched = await namesOf({ filter: condition })
      const rest = await namesOf({ filter: { $not: condition } })

      expect(matched).toEqual(['team'])
      expect(rest).toEqual(['about', 'alice', 'contact'])
    }))

  test('filters by type, slug path with slashes around it and the variant timestamps', () =>
    withUser(async (client) => {
      const { nodes, id, namesOf } = await seedSite(client)
      await withOwner(client, async () => {
        await client.query(
          `update app_public.document_variant set updated_at = '2020-01-01' where document_id = $1`,
          [id('alice')],
        )
        await client.query(
          `update app_public.document_variant set published_at = '2020-01-01' where document_id = $1`,
          [id('contact')],
        )
      })

      expect(await namesOf({ filter: { $type: 'post' } })).toEqual([
        'team',
        'alice',
      ])
      expect(
        await namesOf({
          filter: { $slugPath: `/${nodes.get('team')!.slugPath}/` },
        }),
      ).toEqual(['team'])
      expect(
        await namesOf({
          filter: { $updatedAt: { lt: '2021-01-01' } },
        }),
      ).toEqual(['alice'])
      expect(
        await namesOf({
          filter: { $publishedAt: { lt: '2021-01-01' } },
        }),
      ).toEqual(['contact'])
    }))

  test('sorts by name both ways, continuing after a cursor or skipping an offset', () =>
    withUser(async (client) => {
      const { id, namesOf } = await seedSite(client)
      const byName = { sort: '$name' }

      expect(await namesOf(byName)).toEqual([
        'about',
        'alice',
        'contact',
        'team',
      ])
      expect(await namesOf({ ...byName, after: id('alice') })).toEqual([
        'contact',
        'team',
      ])
      expect(
        await namesOf({
          ...byName,
          desc: true,
          after: id('contact'),
        }),
      ).toEqual(['alice', 'about'])
      expect(await namesOf({ ...byName, offset: 1, first: 2 })).toEqual([
        'alice',
        'contact',
      ])
    }))

  test('a cursor document outside the tree is stale', () =>
    withUser(async (client) => {
      const { ids } = await seedSite(client, false)

      const error = await rejectionOf(
        readDocuments(client, ids, { after: ids[0] }),
      )

      expect(error.code).toBe('BL014')
    }))

  test('narrows data to the named meta fields', () =>
    withUser(async (client) => {
      const { ids } = await seedSite(client)

      const [all] = await readDocuments(client, ids, { first: 1 })
      const [narrowed] = await readDocuments(client, ids, {
        first: 1,
        fields: ['title'],
      })

      expect(all!.data).toEqual({ title: 'About', summary: 'Us' })
      expect(narrowed!.data).toEqual({ title: 'About' })
    }))

  test('counts up to the cap', () =>
    withUser(async (client) => {
      const { ids } = await seedSite(client)

      expect(await countDocuments(client, ids, {})).toBe(4)
      expect(
        await countDocuments(client, ids, { filter: { $type: 'post' } }),
      ).toBe(2)
      expect(await countDocuments(client, ids, { cap: 2 })).toBe(3)
    }))

  test('live reads show the published name while a rename is pending, draft reads the new one', () =>
    withUser(async (client) => {
      const { nodes, namesOf } = await seedSite(client)
      await client.query(
        `update app_public.document_tree set name = 'renamed' where id = $1`,
        [nodes.get('about')!.nodeId],
      )

      expect(await namesOf({ first: 1 })).toEqual(['about'])
      expect(await namesOf({ first: 1, published: false })).toEqual(['renamed'])
    }))

  test('draft reads list never-published pages with their draft meta', () =>
    withUser(async (client) => {
      const { ids } = await seedSite(client, false)

      const drafts = await readDocuments(client, ids, {
        published: false,
        first: 1,
      })

      expect(await readDocuments(client, ids)).toEqual([])
      expect(drafts.map((row) => [row.name, row.status, row.data])).toEqual([
        ['about', 'draft', { title: 'About', summary: 'Us' }],
      ])
    }))

  test('draft reads need content_read', () =>
    withUser(async (client) => {
      const { ids } = await seedSite(client)
      await readAsSite(client)

      const error = await rejectionOf(
        readDocuments(client, ids, { published: false }),
      )

      expect(error.code).toBe('42501')
    }))

  test('rejects keys documents do not have', () =>
    withUser(async (client) => {
      const { ids } = await seedSite(client)

      const error = await rejectionOf(
        readDocuments(client, ids, { filter: { title: 'About' } }),
      )

      expect(error.code).toBe('BL013')
    }))

  test('names every problem of a refused filter and sort', () =>
    withUser(async (client) => {
      const { ids } = await seedSite(client)

      const error = await rejectionOf(
        readDocuments(client, ids, {
          filter: { $id: 'x', $nope: 1, title: 'About' },
          sort: '$nope',
        }),
      )

      expect(error).toMatchObject({
        code: 'BL013',
        message:
          'Value "x" does not fit field $id; Documents have no filter key $nope; Meta field title needs a single $type; Documents cannot be sorted by $nope',
      })
    }))
})
