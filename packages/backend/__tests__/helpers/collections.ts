import type { PoolClient } from 'pg'

import { defineCollection, field } from '@rblocks/core/schema'
import * as z from 'zod'

export const redirects = defineCollection({
  name: 'redirects',
  titleField: 'source',
  publishable: true,
  publicRead: true,
  fields: z.object({
    source: field.string({ index: 'unique' }),
    target: field.string(),
    permanent: field.boolean({ index: true }),
    hits: field.number({ index: true }).optional(),
    since: field.date({ index: true }).optional(),
    tags: field.array(field.string({ index: true })),
    cta: field
      .discriminatedUnion('kind', [
        z.object({
          kind: z.literal('link'),
          label: field.string({ index: true }),
        }),
        z.object({ kind: z.literal('none') }),
      ])
      .optional(),
  }),
})

export const submissions = defineCollection({
  name: 'submissions',
  titleField: 'email',
  fields: z.object({
    email: field.string(),
    message: field.string({ widget: 'textarea' }),
    form: field.enum({ options: ['contact', 'newsletter'], index: true }),
  }),
})

export interface Item {
  id: string
  revision: number
  status: string
  order_index: string | null
  published_data: unknown
  deleted_at: Date | null
}

export async function createItem(
  client: PoolClient,
  collection: string,
  data: object,
  orderIndex: string | null = null,
) {
  const { rows } = await client.query<Item>(
    'select * from app_public.create_collection_item($1, $2::jsonb, $3)',
    [collection, JSON.stringify(data), orderIndex],
  )
  return rows[0]!
}

/** Replaces an item's draft at its current revision. */
export function updateItem(client: PoolClient, id: string, data: object) {
  return client.query(
    `select app_public.update_collection_item($1, $2::jsonb, revision)
     from app_public.collection_item where id = $1`,
    [id, JSON.stringify(data)],
  )
}

/** Deletes an item's draft at its current revision. */
export function deleteItem(client: PoolClient, id: string) {
  return client.query(
    `select app_public.delete_collection_item($1, revision)
     from app_public.collection_item where id = $1`,
    [id],
  )
}

/** Restores a deleted item at its current revision, below `parent` or at the top level when given. */
export function restoreItem(
  client: PoolClient,
  id: string,
  place: { parent?: string; toRoot?: boolean } = {},
) {
  return client.query(
    `select app_public.restore_collection_item($1, revision, null, $2, $3)
     from app_public.collection_item where id = $1`,
    [id, place.parent ?? null, place.toRoot ?? false],
  )
}

export function redirect(source: string, extra: object = {}) {
  return { source, target: '/new', permanent: false, tags: [], ...extra }
}

export async function listItems(
  client: PoolClient,
  collection: string,
  options: {
    published?: boolean
    filter?: object
    sort?: string
    desc?: boolean
    search?: string
    after?: string
    first?: number
  } = {},
) {
  const { rows } = await client.query<Item & { data: Record<string, string> }>(
    `select * from app_public.collection_items($1, $2, $3::jsonb, $4, $5, $6, $7, $8)`,
    [
      collection,
      options.published ?? false,
      options.filter ? JSON.stringify(options.filter) : null,
      options.sort ?? null,
      options.desc ?? false,
      options.search ?? null,
      options.after ?? null,
      options.first ?? 50,
    ],
  )
  return rows
}

export const sources = (rows: { data: Record<string, string> }[]) =>
  rows.map((row) => row.data['source'])

/** The database error a write raised, with its SQLSTATE and detail. */
export async function rejectionOf(write: Promise<unknown>) {
  try {
    await write
  } catch (cause) {
    return cause as { code: string; detail: string }
  }
  throw new Error('The write succeeded')
}

/** Leaves the session `content_read_published` only, as the site's token reads. */
export async function readAsSite(client: PoolClient) {
  await client.query(
    `select set_config('jwt.claims.permissions', 'content_read_published', true)`,
  )
}
