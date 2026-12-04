import * as z from 'zod'

import type { McpCollectionsQuery } from '#gql/graphql.js'
import type { GraphQLClient } from '#graphql/client.js'
import type { CollectionDescriptor } from '#registry/collections.js'
import type { ToolServer } from '#tools/guard.js'

import {
  LookupFieldSchema,
  ReferenceFieldSchema,
  RichTextConstraintSchema,
} from '#tools/constraint-schemas.js'
import { jsonResult } from '#tools/result.js'

import { CollectionsQuery } from './operations.js'
import { collectionNameInput } from './schemas.js'

type CollectionRow = NonNullable<
  NonNullable<McpCollectionsQuery['collections']>['nodes'][number]
>

const SummarySchema = z.object({
  name: z.string(),
  label: z.string().optional(),
  titleField: z.string(),
  publishable: z.boolean(),
  sortable: z.boolean(),
  tree: z.boolean(),
  itemCount: z
    .number()
    .nullable()
    .describe(
      'Draft items; 10001 means more than 10,000. Null when not synced.',
    ),
  synced: z
    .boolean()
    .describe(
      'False until the backend holds this definition; reads and writes fail until the app syncs it.',
    ),
})

const ListOutputSchema = z.object({ collections: z.array(SummarySchema) })

const IndexedKeySchema = z.object({
  key: z.string(),
  kind: z.enum(['text', 'number', 'boolean', 'time', 'uuid']),
  unique: z.literal(true).optional(),
  multiple: z.literal(true).optional(),
  within: z.literal(true).optional(),
})

const DescriptorSchema = z.object({
  name: z.string(),
  label: z.string().optional(),
  description: z.string().optional(),
  titleField: z.string(),
  publishable: z.boolean(),
  sortable: z.boolean(),
  parentField: z.string().optional(),
  slugField: z.string().optional(),
  dataSchema: z.record(z.string(), z.unknown()),
  externalFields: z.array(z.string()),
  richText: z.array(RichTextConstraintSchema),
  references: z.array(ReferenceFieldSchema),
  lookups: z.array(LookupFieldSchema).optional(),
  indexed: z.array(IndexedKeySchema),
  systemKeys: z.array(z.string()),
  sortKeys: z.array(z.string()),
  removedOnDelete: z.array(
    z.object({ collection: z.string(), field: z.string() }),
  ),
  defaultValues: z.record(z.string(), z.unknown()).optional(),
}) satisfies z.ZodType<CollectionDescriptor>

const DescribeOutputSchema = z.object({
  collections: z.array(DescriptorSchema),
})

const LIST_DESCRIPTION = [
  'List the collections this project defines with their flags and draft item',
  'counts. Call describe_collections for their fields and query keys.',
  'Publishable collections stage writes in the draft publish; the others are',
  'live at once.',
].join(' ')

const DESCRIBE_DESCRIPTION = [
  'Describe collections: item fields as JSON Schema (`dataSchema`), the',
  '`defaultValues` of new items, and the keys find_collection_items takes.',
  '`indexed` keys filter `where`: `multiple` lists match when one value fits,',
  '`uuid` keys hold item ids, `within` keys reference a tree and also take',
  '`{ "within": [ids] }`. `systemKeys` are the `$` keys of `where`; `sortKeys`',
  'what `orderBy` takes. `$status` filters drafts by `draft`, `published` or',
  '`changed`. `unique` keys can match items for upserts.',
  '`references` are asset, link and item fields, written as an id or null;',
  '`lookups` take an option `value` from search_lookup. In a tree,',
  '`parentField` holds the parent item and `slugField` the path segment.',
  '`removedOnDelete` names the fields that drop their references to a',
  'deleted item. A `*` in a path stands for any array index.',
].join(' ')

const syncedWith = (
  descriptor: CollectionDescriptor,
  row: CollectionRow | undefined,
) =>
  row !== undefined &&
  row.retiredAt === null &&
  row.titleField === descriptor.titleField &&
  row.publishable === descriptor.publishable &&
  row.sortable === descriptor.sortable &&
  (row.parentField ?? undefined) === descriptor.parentField &&
  (row.slugField ?? undefined) === descriptor.slugField

async function listCollections(
  gql: GraphQLClient,
  collections: readonly CollectionDescriptor[],
) {
  if (collections.length === 0) return jsonResult({ collections: [] })
  const data = await gql(CollectionsQuery, {})
  const rows = new Map(
    (data.collections?.nodes ?? []).flatMap((row) =>
      row ? [[row.name, row] as const] : [],
    ),
  )
  return jsonResult({
    collections: collections.map((descriptor) => {
      const row = rows.get(descriptor.name)
      const synced = syncedWith(descriptor, row)
      return {
        name: descriptor.name,
        ...(descriptor.label === undefined ? {} : { label: descriptor.label }),
        titleField: descriptor.titleField,
        publishable: descriptor.publishable,
        sortable: descriptor.sortable,
        tree: descriptor.parentField !== undefined,
        itemCount: synced ? (row?.itemCount ?? null) : null,
        synced,
      }
    }),
  })
}

export function registerListCollectionsTool(
  server: ToolServer,
  gql: GraphQLClient,
  collections: readonly CollectionDescriptor[],
) {
  server.registerTool(
    'list_collections',
    {
      title: 'List collections',
      description: LIST_DESCRIPTION,
      inputSchema: z.object({}),
      outputSchema: ListOutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => listCollections(gql, collections),
  )
}

export function registerDescribeCollectionsTool(
  server: ToolServer,
  collections: readonly CollectionDescriptor[],
) {
  const byName = new Map(
    collections.map((descriptor) => [descriptor.name, descriptor]),
  )
  server.registerTool(
    'describe_collections',
    {
      title: 'Describe collections',
      description: DESCRIBE_DESCRIPTION,
      inputSchema: z.strictObject({
        names: z
          .array(collectionNameInput(collections))
          .min(1)
          .describe('Every collection you intend to read or write, at once.'),
      }),
      outputSchema: DescribeOutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ names }) =>
      jsonResult({
        collections: [...new Set(names)].map((entry) => byName.get(entry)!),
      }),
  )
}
