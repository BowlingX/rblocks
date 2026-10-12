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
) {
  const { rows } = await client.query<Item>(
    'select * from app_public.create_collection_item($1, $2::jsonb)',
    [collection, JSON.stringify(data)],
  )
  return rows[0]!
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
