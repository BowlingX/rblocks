import { defineCollection, field } from '@rblocks/core/schema'
import { describe, expect, test } from 'vitest'
import * as z from 'zod'

import { createItem, updateItem } from '../helpers/collections.js'
import { syncIndexSpec } from '../helpers/index-spec.js'
import { observeNotifications } from '../helpers/notifications.js'
import { openOwnerClient } from '../helpers/pg-session.js'
import { becomePublisher } from '../helpers/publish.js'
import { committed, dropItems } from '../helpers/races.js'
import { addTreeFolder } from '../helpers/tree.js'

describe('pg_notify subscription triggers', () => {
  test('document_tree:all fires create/update/delete', async () => {
    let treeId = ''
    const events = await observeNotifications(
      ['document_tree:all'],
      async (client) => {
        await becomePublisher(client)
        const folder = await addTreeFolder(client, null, 'Sub Trigger Test')
        treeId = folder.id
        await client.query(
          `update app_public.document_tree set name = 'Renamed' where id = $1`,
          [treeId],
        )
        await client.query(`select * from app_public.delete_tree_node($1)`, [
          treeId,
        ])
      },
      3,
    )
    const channel = events.filter((e) => e.channel === 'document_tree:all')
    const names = channel.map((e) => e.payload.event)
    expect(names).toContain('create')
    expect(names).toContain('update')
    expect(names).toContain('delete')
    for (const e of channel) {
      expect(typeof e.payload.id).toBe('string')
      expect(e.payload.id.length).toBeGreaterThan(0)
    }

    await using cleanup = await openOwnerClient()
    await cleanup.client.query(
      `delete from app_public.document_tree where id = $1`,
      [treeId],
    )
  })

  test('document_tree:all announces a moved subtree once', async () => {
    const ids: string[] = []
    let movedId = ''
    const events = await observeNotifications(
      ['document_tree:all'],
      async (client) => {
        await becomePublisher(client)
        const source = await addTreeFolder(client, null, 'Sub Move Source')
        const target = await addTreeFolder(client, null, 'Sub Move Target')
        ids.push(source.id, target.id)
        movedId = source.id
        for (let index = 0; index < 5; index++) {
          await addTreeFolder(client, source.id, `Sub Move Child ${index}`)
        }
        await client.query(`select app_public.move_tree_node($1, $2)`, [
          source.id,
          target.id,
        ])
      },
      8,
    )
    const updates = events
      .filter((e) => e.channel === 'document_tree:all')
      .filter((e) => e.payload.event !== 'create')
    expect(updates.map((e) => e.payload)).toEqual([
      { event: 'subtree', id: movedId },
    ])

    await using cleanup = await openOwnerClient()
    await cleanup.client.query(
      `delete from app_public.document_tree where id = any($1)`,
      [ids],
    )
  })

  test('document_tree:all announces a deleted branch once', async () => {
    let rootId = ''
    const events = await observeNotifications(
      ['document_tree:all'],
      async (client) => {
        await becomePublisher(client)
        const root = await addTreeFolder(client, null, 'Sub Delete Root')
        rootId = root.id
        const child = await addTreeFolder(client, root.id, 'Sub Delete Child')
        await addTreeFolder(client, child.id, 'Sub Delete Grandchild')
        await client.query(`select app_public.delete_tree_node($1)`, [root.id])
      },
      4,
    )
    const deletes = events
      .filter((e) => e.channel === 'document_tree:all')
      .filter((e) => e.payload.event === 'delete')
    expect(deletes.map((e) => e.payload)).toEqual([
      { event: 'delete', id: rootId },
    ])
  })

  test('document_tree:all announces a restored branch once', async () => {
    let rootId = ''
    const events = await observeNotifications(
      ['document_tree:all'],
      async (client) => {
        await becomePublisher(client)
        const root = await addTreeFolder(client, null, 'Sub Restore Root')
        rootId = root.id
        const child = await addTreeFolder(client, root.id, 'Sub Restore Child')
        await addTreeFolder(client, child.id, 'Sub Restore Grandchild')
        await client.query(`select app_public.delete_tree_node($1)`, [root.id])
        await client.query(`select app_public.restore_deleted_tree_node($1)`, [
          root.id,
        ])
      },
      5,
    )
    const channel = events.filter((e) => e.channel === 'document_tree:all')
    const afterDelete = channel.slice(
      channel.findIndex((e) => e.payload.event === 'delete') + 1,
    )
    expect(afterDelete.map((e) => e.payload)).toEqual([
      { event: 'subtree', id: rootId },
    ])

    await using cleanup = await openOwnerClient()
    await cleanup.client.query(
      `delete from app_public.document_tree where id = $1`,
      [rootId],
    )
  })

  test('publish_operation:all announces a bulk change once per publish', async () => {
    let rootId = ''
    const events = await observeNotifications(
      ['publish_operation:all'],
      async (client) => {
        await becomePublisher(client)
        const root = await addTreeFolder(client, null, 'Sub Ops Root')
        rootId = root.id
        await addTreeFolder(client, root.id, 'Sub Ops Child A')
        await addTreeFolder(client, root.id, 'Sub Ops Child B')
      },
      1,
    )
    expect(events.map((e) => e.payload)).toEqual([
      {
        event: 'changed',
        id: expect.any(String),
        variantOps: false,
        collection: null,
      },
    ])

    await using cleanup = await openOwnerClient()
    await cleanup.client.query(
      `delete from app_public.document_tree where id = $1`,
      [rootId],
    )
  })

  test('publish_operation:all announces every save of a publishable collection item', async () => {
    const notes = defineCollection({
      name: 'sub-drafts',
      titleField: 'title',
      publishable: true,
      fields: z.object({ title: field.string() }),
    })
    const id = await committed(async (client) => {
      await syncIndexSpec(client, { collections: [notes] })
      return (await createItem(client, 'sub-drafts', { title: 'First' })).id
    })
    try {
      const events = await observeNotifications(
        ['publish_operation:all'],
        async (client) => {
          await becomePublisher(client)
          await updateItem(client, id, { title: 'Second' })
        },
        1,
      )
      expect(events.map((e) => e.payload)).toEqual([
        expect.objectContaining({ collection: 'sub-drafts' }),
      ])
    } finally {
      await dropItems([id])
      await using cleanup = await openOwnerClient()
      await cleanup.client.query(
        `delete from app_public.collection where name = 'sub-drafts'`,
      )
    }
  })

  test('publish:all fires create + status-flip update only', async () => {
    let publishId = ''
    const events = await observeNotifications(
      ['publish:all'],
      async (client) => {
        await client.query(
          `insert into app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
           values ('sub-pub-user', 'Sub Pub', 'sub-pub@test.com', true, 'publisher', now(), now())
           on conflict (id) do nothing`,
        )
        // Use 'pending' to avoid the publish_only_one_draft unique constraint
        // colliding with any leftover draft from a sibling test.
        const {
          rows: [pub],
        } = await client.query<{ id: string }>(
          `insert into app_public.publish (status, created_by)
           values ('pending', 'sub-pub-user')
           returning id`,
        )
        publishId = pub!.id
        // updated_at-only change — must NOT fire (trigger is `update of status`)
        await client.query(
          `update app_public.publish set updated_at = now() where id = $1`,
          [publishId],
        )
        // status flip — must fire
        await client.query(
          `update app_public.publish set status = 'applied' where id = $1`,
          [publishId],
        )
      },
      2,
    )
    const pubEvents = events.filter((e) => e.channel === 'publish:all')
    expect(pubEvents.map((e) => e.payload.event)).toEqual(['create', 'update'])

    await using cleanup = await openOwnerClient()
    await cleanup.client.query(`delete from app_public.publish where id = $1`, [
      publishId,
    ])
    await cleanup.client.query(
      `delete from app_auth."user" where id = 'sub-pub-user'`,
    )
  })

  test('collection:changed announces draft writes of a publishable collection with their items, re-saves included', async () => {
    const notes = defineCollection({
      name: 'sub-draft-writes',
      titleField: 'title',
      publishable: true,
      fields: z.object({ title: field.string() }),
    })
    const item = await committed(async (client) => {
      await syncIndexSpec(client, { collections: [notes] })
      return createItem(client, 'sub-draft-writes', { title: 'First' })
    })
    const expectAnnounced = async (title: string) => {
      const events = await observeNotifications(
        ['collection:changed'],
        async (client) => {
          await becomePublisher(client)
          await updateItem(client, item.id, { title })
        },
        1,
      )
      expect(events.map((e) => e.payload)).toEqual([
        { event: 'draft', id: item.collection_id, items: [item.id] },
      ])
    }
    try {
      await expectAnnounced('Second')
      await expectAnnounced('Third')
    } finally {
      await dropItems([item.id])
      await using cleanup = await openOwnerClient()
      await cleanup.client.query(
        `delete from app_public.collection where name = 'sub-draft-writes'`,
      )
    }
  })

  test('collection:changed announces a draft write of a session without a user, which has no draft publish to join', async () => {
    const notes = defineCollection({
      name: 'sub-userless',
      titleField: 'title',
      publishable: true,
      fields: z.object({ title: field.string() }),
    })
    const item = await committed(async (client) => {
      await syncIndexSpec(client, { collections: [notes] })
      return createItem(client, 'sub-userless', { title: 'First' })
    })
    try {
      const events = await observeNotifications(
        ['collection:changed'],
        async (client) => {
          await client.query(
            'select app_private.collection_items_written($1, array[$2]::uuid[])',
            [item.collection_id, item.id],
          )
        },
        1,
      )
      expect(events.map((e) => e.payload)).toEqual([
        { event: 'draft', id: item.collection_id, items: [item.id] },
      ])
    } finally {
      await dropItems([item.id])
      await using cleanup = await openOwnerClient()
      await cleanup.client.query(
        `delete from app_public.collection where name = 'sub-userless'`,
      )
    }
  })

  test('collection:changed announces a write of a publishable collection that queues no operation', async () => {
    const notes = defineCollection({
      name: 'sub-quiet',
      titleField: 'title',
      publishable: true,
      fields: z.object({ title: field.string() }),
    })
    const item = await committed(async (client) => {
      await syncIndexSpec(client, { collections: [notes] })
      return createItem(client, 'sub-quiet', { title: 'Draft' })
    })
    try {
      const events = await observeNotifications(
        ['collection:changed'],
        async (client) => {
          await client.query(
            'delete from app_public.publish_operation where target_id = $1',
            [item.id],
          )
          await becomePublisher(client)
          await client.query(
            'select app_public.delete_collection_item($1, $2)',
            [item.id, item.revision],
          )
        },
        1,
      )
      expect(events).toEqual([
        {
          channel: 'collection:changed',
          payload: {
            event: 'draft',
            id: item.collection_id,
            items: [item.id],
          },
        },
      ])
    } finally {
      await dropItems([item.id])
      await using cleanup = await openOwnerClient()
      await cleanup.client.query(
        `delete from app_public.collection where name = 'sub-quiet'`,
      )
    }
  })

  test('collection:changed announces writes to collections without a publish flow with their items, up to 100, and reindexes', async () => {
    let collectionId = ''
    const events = await observeNotifications(
      ['collection:changed'],
      async (client) => {
        const { rows } = await client.query<{ id: string }>(
          `insert into app_public.collection (name, title_field, publishable, public_read, sortable, spec)
           values ('sub-notes', 'title', false, true, false, '{}') returning id`,
        )
        collectionId = rows[0]!.id
        await client.query('select app_private.finish_collection_reindex($1)', [
          collectionId,
        ])
        await becomePublisher(client)
        await client.query(
          `select app_private.write_collection_items('sub-notes', '[{"title": "a"}, {"title": "b"}]')`,
        )
        await client.query(
          `select app_private.write_collection_items('sub-notes', (
             select jsonb_agg(jsonb_build_object('title', n::text)) from generate_series(1, 101) n
           ))`,
        )
      },
      3,
    )
    await using cleanup = await openOwnerClient()
    const { rows: imported } = await cleanup.client.query<{ id: string }>(
      `select id from app_public.collection_item
       where collection_id = $1 and data->>'title' in ('a', 'b') order by id`,
      [collectionId],
    )
    expect(events.map(({ payload }) => payload)).toEqual([
      { event: 'reindex', id: collectionId, items: null },
      {
        event: 'changed',
        id: collectionId,
        items: imported.map(({ id }) => id),
      },
      { event: 'changed', id: collectionId, items: null },
    ])

    await cleanup.client.query(
      `delete from app_public.collection_item where collection_id = $1`,
      [collectionId],
    )
    await cleanup.client.query(
      `delete from app_public.collection where id = $1`,
      [collectionId],
    )
  })
})
