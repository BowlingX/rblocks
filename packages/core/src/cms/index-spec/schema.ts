import * as z from 'zod'

import { COLLECTION_NAME } from '#schema/collection.js'

const SEARCH_WEIGHTS = ['A', 'B', 'C', 'D'] as const
const INDEX_VALUE_KINDS = ['text', 'number', 'boolean', 'time', 'uuid'] as const

export type SearchWeight = (typeof SEARCH_WEIGHTS)[number]
export type IndexValueKind = (typeof INDEX_VALUE_KINDS)[number]

/** One segment of a value key; keys join field path segments with `.`. */
export const INDEX_KEY_SEGMENT = /^[\w-]+$/u

const MAX_OWNERS = 1000
const MAX_ENTRIES = 256
const MAX_DATA_SCHEMA_LENGTH = 512 * 1024
const MAX_REVISION_LENGTH = 256

const jsonPath = z.string().min(1).max(1024)
const ownerName = z.string().min(1).max(128)
const fieldKey = z.string().min(1).max(256)

const searchEntrySchema = z.object({
  path: jsonPath,
  weight: z.enum(SEARCH_WEIGHTS),
  richtext: z.boolean(),
})

const valueEntrySchema = z.object({
  key: z
    .string()
    .max(256)
    .refine((key) =>
      key.split('.').every((segment) => INDEX_KEY_SEGMENT.test(segment)),
    ),
  kind: z.enum(INDEX_VALUE_KINDS),
  unique: z.boolean(),
  multiple: z.boolean(),
  paths: z.array(jsonPath).min(1).max(32),
})

const searchOwnerSchema = z.object({
  search: z.array(searchEntrySchema).max(MAX_ENTRIES),
})

const documentOwnerSchema = searchOwnerSchema.extend({
  values: z.array(valueEntrySchema).max(MAX_ENTRIES),
})

const collectionOwnerSchema = searchOwnerSchema.extend({
  titleField: fieldKey,
  publishable: z.boolean(),
  publicRead: z.boolean(),
  sortable: z.boolean(),
  /** The indexed self-reference naming each item's parent; absent for flat collections. */
  parentField: fieldKey.optional(),
  /** The text field holding each item's slug path segment; absent without slug paths. */
  slugField: fieldKey.optional(),
  /** Top-level reference fields whose references are removed when their item is deleted. */
  deleteRules: z
    .array(
      z.object({
        field: fieldKey,
        target: z.string().regex(COLLECTION_NAME),
      }),
    )
    .max(MAX_ENTRIES)
    .optional(),
  values: z.array(valueEntrySchema).max(MAX_ENTRIES),
  /** JSON Schema of the collection's item data; the backend validates every item write with it. */
  dataSchema: z
    .record(z.string(), z.unknown())
    .refine(
      (schema) => JSON.stringify(schema).length <= MAX_DATA_SCHEMA_LENGTH,
      {
        error: `At most ${MAX_DATA_SCHEMA_LENGTH} characters of JSON Schema.`,
      },
    ),
})

function owners<T extends z.ZodType>(name: z.ZodType<string>, owner: T) {
  return z
    .record(name, owner)
    .refine((record) => Object.keys(record).length <= MAX_OWNERS, {
      error: `At most ${MAX_OWNERS} types per kind.`,
    })
}

/**
 * The searchable and indexed paths of an app's schemas as the backend stores
 * them, in lax JSONPath relative to component props, document meta or item data.
 */
export const contentIndexSpecSchema = z.object({
  version: z.literal(1),
  /** The app's schema revision; the backend announces a changed one to clients. */
  revision: z.string().min(1).max(MAX_REVISION_LENGTH).optional(),
  components: owners(ownerName, searchOwnerSchema),
  documents: owners(ownerName, documentOwnerSchema),
  collections: owners(z.string().regex(COLLECTION_NAME), collectionOwnerSchema),
})

export type ContentIndexSpec = z.output<typeof contentIndexSpecSchema>
export type SearchEntry = z.output<typeof searchEntrySchema>
export type ValueEntry = z.output<typeof valueEntrySchema>
