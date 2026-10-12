import type { PoolClient } from 'pg'

import { itemReference, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'
import { expect } from 'vitest'
import * as z from 'zod'

import { createItem } from './collections.js'
import { syncIndexSpec } from './index-spec.js'
import { withOwner } from './pg-session.js'
import { currentDraftId } from './publish.js'

export const topics = defineCollection({
  name: 'path-topics',
  titleField: 'name',
  sortable: true,
  publishable: true,
  parentField: 'parent',
  slugField: 'slug',
  fields: z.object({
    name: field.string(),
    slug: field.string(),
    parent: reference('path-topics', { index: true }),
  }),
})

export const flat = defineCollection({
  ...topics,
  parentField: undefined,
  slugField: undefined,
})

export const topic = (name: string, parent: string | null = null) => ({
  name,
  slug: name.toLowerCase(),
  parent: parent ? itemReference('path-topics', parent) : null,
})

export async function begin(client: PoolClient) {
  await syncIndexSpec(client, { collections: [topics] })
}

export const create = (
  client: PoolClient,
  data: object,
  orderIndex: string | null = null,
  collection = 'path-topics',
) => createItem(client, collection, data, orderIndex)

const columns = (live: boolean) => (live ? 'published_' : '')

export async function paths(client: PoolClient, live = false) {
  const prefix = columns(live)
  const { rows } = await client.query<{
    name: string
    depth: number
    slug_path: string | null
  }>(
    `select ${prefix}data ->> 'name' as name, nlevel(${prefix}path) as depth, ${prefix}slug_path as slug_path
     from app_public.collection_item
     where collection_id = (select id from app_public.collection where name = 'path-topics')
       and ${prefix}sort_path is not null
     order by ${prefix}sort_path collate "C"`,
  )
  return rows
}

/** The stored paths equal a full recomputation. */
export async function expectCanonical(client: PoolClient, live = false) {
  const prefix = columns(live)
  const stale = await withOwner(client, async () => {
    const { rows } = await client.query(
      `select i.id
       from app_public.collection c
       cross join lateral app_private.collection_paths(c.id, null, $1) p
       join app_public.collection_item i on i.id = p.id
       where c.name = 'path-topics'
         and (i.${prefix}path, i.${prefix}sort_path, i.${prefix}slug_path)
           is distinct from (p.path, p.sort_path, p.slug_path)`,
      [live],
    )
    return rows
  })
  expect(stale).toEqual([])
}

/** Submits the pending operations of the given items (all when null) as a publish of their own. */
export async function submit(
  client: PoolClient,
  ids: readonly string[] | null,
) {
  const { rows } = await client.query<{ id: string }>(
    `select (app_public.submit_publish($1, null, array(
       select id from app_public.publish_operation
       where publish_id = $1 and status = 'pending' and ($2::uuid[] is null or target_id = any ($2))
     ))).id`,
    [await currentDraftId(client), ids],
  )
  return rows[0]!.id
}

/** Applies a submitted publish `limit` collection operations per pass and returns its operations. */
export async function apply(
  client: PoolClient,
  publishId: string,
  limit = 100,
) {
  await client.query(`select app_private.start_applying_publish($1)`, [
    publishId,
  ])
  const pass = async (): Promise<void> => {
    const { rows } = await client.query<{ count: number }>(
      `select app_private.apply_collection_ops($1, $2) as count`,
      [publishId, limit],
    )
    if (rows[0]!.count === limit) await pass()
  }
  await pass()
  await client.query(`select app_private.finish_publish($1)`, [publishId])
  const { rows } = await client.query<{
    target_id: string
    status: string
    error_reason: string | null
  }>(
    `select target_id, status, error_reason from app_public.publish_operation
     where publish_id = $1 order by target_id`,
    [publishId],
  )
  return rows
}

export async function publish(
  client: PoolClient,
  ids: readonly string[] | null = null,
  limit?: number,
) {
  return apply(client, await submit(client, ids), limit)
}

export const nameOrder = (rows: { name: string }[]) =>
  rows.map((row) => row.name)
