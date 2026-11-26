import type { CollectionSchema } from '@rblocks/core/schema'
import type { PoolClient } from 'pg'

import { buildContentIndexSpec } from '@rblocks/core/cms/index-spec'
import { defineCollection, field } from '@rblocks/core/schema'
import { describe, expect, test } from 'vitest'
import * as z from 'zod'

import { syncIndexSpec } from '../helpers/index-spec.js'
import { observeNotifications } from '../helpers/notifications.js'
import { becomeOwner } from '../helpers/pg-session.js'
import { becomePublisher, withPublisher } from '../helpers/publish.js'

const notes = defineCollection({
  name: 'schema-notes',
  titleField: 'title',
  fields: z.object({ title: field.string() }),
})

const shortNotes = defineCollection({
  ...notes,
  fields: z.object({ title: field.string().max(80) }),
})

async function storedRevision(client: PoolClient) {
  await becomeOwner(client)
  const { rows } = await client.query<{ revision: string }>(
    'select revision from app_private.site_schema',
  )
  await becomePublisher(client)
  return rows[0]!.revision
}

async function fallbackRevision(client: PoolClient, spec: object) {
  const { rows } = await client.query<{ revision: string }>(
    `select 'spec:' || md5($1::jsonb::text) as revision`,
    [JSON.stringify(spec)],
  )
  return rows[0]!.revision
}

describe('the site schema revision', () => {
  test('stores the revision a sync reports', () =>
    withPublisher(async (client) => {
      await syncIndexSpec(client, { collections: [notes] }, 'build-1')

      expect(await storedRevision(client)).toBe('build-1')
    }))

  test('falls back to the md5 of the spec without a revision', () =>
    withPublisher(async (client) => {
      await syncIndexSpec(client, { collections: [notes] })

      expect(await storedRevision(client)).toBe(
        await fallbackRevision(
          client,
          buildContentIndexSpec({ collections: [notes] }),
        ),
      )
    }))

  test('takes a new fallback revision for a sync that only retires a collection or only changes a data schema', () =>
    withPublisher(async (client) => {
      const specOf = (collection: CollectionSchema) =>
        buildContentIndexSpec({ collections: [collection] }).collections[
          'schema-notes'
        ]!
      expect({ ...specOf(shortNotes), dataSchema: null }).toEqual({
        ...specOf(notes),
        dataSchema: null,
      })

      await syncIndexSpec(client, { collections: [notes] })
      const synced = await storedRevision(client)
      await syncIndexSpec(client, {})
      const retired = await storedRevision(client)
      await syncIndexSpec(client, { collections: [shortNotes] })
      const reshaped = await storedRevision(client)

      expect(new Set([synced, retired, reshaped]).size).toBe(3)
    }))

  test('announces a changed revision once and stays silent for an identical sync', async () => {
    const first = `build-${crypto.randomUUID()}`
    const second = `build-${crypto.randomUUID()}`
    const announced = await observeNotifications(
      ['site_schema:changed'],
      async (client) => {
        await becomePublisher(client)
        await syncIndexSpec(client, {}, first)
      },
      1,
    )
    expect(announced.map((event) => event.payload)).toEqual([
      { revision: first },
    ])

    const repeated = await observeNotifications(
      ['site_schema:changed'],
      async (client) => {
        await becomePublisher(client)
        await syncIndexSpec(client, {}, first)
        await syncIndexSpec(client, {}, second)
      },
      1,
    )
    expect(repeated.map((event) => event.payload)).toEqual([
      { revision: second },
    ])
  })
})
