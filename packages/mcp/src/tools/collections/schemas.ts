import * as z from 'zod'

import type { CollectionDescriptor } from '#registry/collections.js'

const NO_COLLECTION =
  'The app defines no collection this tool works on yet; once it adds one, call the tool again.'

const NO_COLLECTION_INPUT = z
  .string()
  .refine(() => false, NO_COLLECTION)
  .describe(NO_COLLECTION)

/**
 * A `collection` input naming one of `descriptors`. Without any it refuses
 * every name but still lets the tool be listed, so a client that lists tools
 * once finds it after the app adds its first collection.
 */
export function collectionNameInput(
  descriptors: readonly CollectionDescriptor[],
): z.ZodType<string> {
  const [first, ...rest] = descriptors.map((descriptor) => descriptor.name)
  return first === undefined ? NO_COLLECTION_INPUT : z.enum([first, ...rest])
}

const StoredItemSchema = z.object({
  id: z.string(),
  revision: z
    .number()
    .describe(
      'Pass to patch, delete or restore to refuse the write when the item changed since.',
    ),
  status: z.enum(['draft', 'published', 'changed']),
  data: z.record(z.string(), z.unknown()),
  orderIndex: z
    .string()
    .nullable()
    .optional()
    .describe('Opaque sibling-order key, compared by byte.'),
  createdAt: z.string(),
  updatedAt: z.string(),
  publishedAt: z.string().nullable(),
  tree: z
    .object({ ids: z.array(z.string()), slugPath: z.string().nullable() })
    .nullable()
    .optional(),
  deletedAt: z
    .string()
    .optional()
    .describe(
      'Set on an item in the trash; restore_collection_item brings it back.',
    ),
  issues: z
    .string()
    .optional()
    .describe(
      'Why the stored data no longer fits the schema; a patch that fixes the named fields repairs it.',
    ),
})

export const ItemSchema = StoredItemSchema.extend({
  ancestors: z
    .array(StoredItemSchema)
    .optional()
    .describe(
      'The items above a tree item, root first, read with `$ancestors` and the same `fields`.',
    ),
})

export const InvalidItemsSchema = z
  .array(z.object({ id: z.string(), issues: z.string() }))
  .optional()
  .describe(
    'Matching items whose stored data no longer fits the schema; get_collection_item shows their data.',
  )

export const LIVE_INPUT = z
  .boolean()
  .optional()
  .describe(
    'Read what is live instead of the drafts. Only publishable collections differ.',
  )

export const FIELDS_INPUT = z
  .array(z.string())
  .min(1)
  .optional()
  .describe('Top-level fields to read; all of them by default.')

export const EXPAND_INPUT = z
  .array(z.string())
  .min(1)
  .max(16)
  .optional()
  .describe(
    'Reference fields whose items come along under `item`, up to three hops such as `topic.parent`; `$ancestors` reads the items above a tree item.',
  )
