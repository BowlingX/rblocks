import type { PoolClient } from 'pg'

import { describe, expect, test } from 'vitest'

import { pruneCacheChanges } from '#worker/tasks/prune-cache-changes.js'

import { readAsSite } from '../helpers/collections.js'
import {
  asOwner,
  becomeOwner,
  openOwnerClient,
  withOwner,
  withRootDb,
  withUser,
} from '../helpers/pg-session.js'
import { becomePublisher, publishVariant } from '../helpers/publish.js'
import { createDocumentWithContent } from '../helpers/tree.js'
import { buildPoolHelpers } from '../helpers/worker-helpers.js'

interface Change {
  topic: string
  event: string
  subject: string | null
  variant: string | null
  collection: string | null
  items: string[] | null
}

async function changesOf(client: PoolClient, subject: string | null) {
  const { rows } = await client.query<Change>(
    `select c.topic, c.event, c.subject_id as subject,
            (app_public.cache_change_variant(c)).id as variant,
            (app_public.cache_change_collection(c)).name as collection,
            app_public.cache_change_item_ids(c) as items
     from app_public.cache_changes_since(now() - interval '1 second') c
     where c.subject_id is not distinct from $1`,
    [subject],
  )
  return rows
}

async function createCollection(
  client: PoolClient,
  name: string,
  { publishable = false, publicRead = true } = {},
) {
  const { rows } = await client.query<{ id: string }>(
    `insert into app_public.collection (name, title_field, publishable, public_read, sortable, spec)
     values ($1, 'title', $2, $3, false, '{}') returning id`,
    [name, publishable, publicRead],
  )
  return rows[0]!.id
}

const writeItems = (client: PoolClient, name: string, titles: string[]) =>
  client.query(`select app_private.write_collection_items($1, $2::jsonb)`, [
    name,
    JSON.stringify(titles.map((title) => ({ title }))),
  ])

describe('cache changes', () => {
  test('records changes of a live variant, its window flips and its delete, for readers of published content', () =>
    withUser(async (client) => {
      const id = await createDocumentWithContent(client)
      await publishVariant(client, id)
      await asOwner(client, () =>
        client.query(
          `update app_public.document_variant set display_name = 'Renamed' where id = $1`,
          [id],
        ),
      )
      await withOwner(client, () =>
        client.query('select app_private.flip_variant_window($1)', [id]),
      )
      await readAsSite(client)
      const live = { topic: 'document_variant:all', subject: id }
      const nothing = { collection: null, items: null }
      expect(await changesOf(client, id)).toEqual([
        { ...live, event: 'update', variant: id, ...nothing },
        { ...live, event: 'window', variant: id, ...nothing },
      ])

      await withOwner(client, () =>
        client.query(`delete from app_public.document where id = $1`, [id]),
      )
      await readAsSite(client)
      expect((await changesOf(client, id)).at(-1)).toEqual({
        ...live,
        event: 'delete',
        variant: null,
        ...nothing,
      })
    }))

  test('records live collection writes with their items and reindexes, but no draft writes', () =>
    withRootDb(async (client) => {
      const notes = await createCollection(client, 'cache-notes')
      const hidden = await createCollection(client, 'cache-hidden', {
        publicRead: false,
      })
      const drafts = await createCollection(client, 'cache-drafts', {
        publishable: true,
      })
      await client.query('select app_private.finish_collection_reindex($1)', [
        notes,
      ])
      await becomePublisher(client)
      await writeItems(client, 'cache-notes', ['a'])
      await writeItems(client, 'cache-hidden', ['b'])
      await writeItems(client, 'cache-drafts', ['c'])
      await becomeOwner(client)
      const { rows: items } = await client.query<{ id: string }>(
        `select id from app_public.collection_item where collection_id = $1`,
        [notes],
      )

      await becomePublisher(client)
      await readAsSite(client)
      const collection = { topic: 'collection:changed', variant: null }
      expect(await changesOf(client, notes)).toEqual([
        {
          ...collection,
          event: 'reindex',
          subject: notes,
          collection: 'cache-notes',
          items: null,
        },
        {
          ...collection,
          event: 'changed',
          subject: notes,
          collection: 'cache-notes',
          items: items.map(({ id }) => id),
        },
      ])
      expect(await changesOf(client, hidden)).toEqual([
        {
          ...collection,
          event: 'changed',
          subject: hidden,
          collection: null,
          items: null,
        },
      ])
      expect(await changesOf(client, drafts)).toEqual([])
    }))

  test('records a finished document reindex', () =>
    withRootDb(async (client) => {
      await client.query('select app_private.finish_document_reindex()')
      await becomePublisher(client)
      await readAsSite(client)
      expect(await changesOf(client, null)).toContainEqual({
        topic: 'document_index:changed',
        event: 'reindex',
        subject: null,
        variant: null,
        collection: null,
        items: null,
      })
    }))

  test('dates a change to the end of its transaction, so a replay finds one that committed late', () =>
    withRootDb(async (client) => {
      await client.query('select app_private.finish_document_reindex()')
      const { rows } = await client.query<{ disconnected: string }>(
        'select clock_timestamp()::text as disconnected',
      )
      await client.query('set constraints all immediate')
      const { rows: missed } = await client.query<{ topic: string }>(
        'select topic from app_public.cache_changes_since($1)',
        [rows[0]!.disconnected],
      )
      expect(missed).toEqual([{ topic: 'document_index:changed' }])
    }))

  test('shows nothing to a reader without content access', () =>
    withRootDb(async (client) => {
      await client.query('select app_private.finish_document_reindex()')
      await becomePublisher(client)
      await client.query(
        `select set_config('jwt.claims.permissions', 'asset_read', true)`,
      )
      expect(await changesOf(client, null)).toEqual([])
    }))

  test('prunes changes older than a day', async () => {
    await using owner = await openOwnerClient()
    const { rows } = await owner.client.query<{ id: string }>(
      `insert into app_public.cache_change (topic, event)
       values ('document_index:changed', 'reindex'),
              ('document_index:changed', 'reindex')
       returning id`,
    )
    await owner.client.query(
      `update app_public.cache_change set created_at = now() - interval '2 days'
       where id = $1`,
      [rows[0]!.id],
    )
    await pruneCacheChanges({}, buildPoolHelpers(getDbPool()))
    const { rows: kept } = await owner.client.query<{ id: string }>(
      `select id from app_public.cache_change where id = any($1)`,
      [rows.map(({ id }) => id)],
    )
    expect(kept).toEqual([rows[1]])
    await owner.client.query(
      `delete from app_public.cache_change where id = $1`,
      [rows[1]!.id],
    )
  })
})
