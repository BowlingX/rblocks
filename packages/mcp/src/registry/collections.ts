import type { CollectionRegistry, CollectionSchema } from '@rblocks/core/schema'

import {
  buildContentIndexSpec,
  type ContentIndexSpec,
} from '@rblocks/core/cms/index-spec'
import { collectExternalFields } from '@rblocks/core/schema'

import type { FieldConstraints } from './field-constraints.js'
import type { ReferenceFieldConstraint } from './reference-fields.js'

import { projectFieldSchema } from './field-constraints.js'
import { projectDefaults } from './project-schema.js'

type CollectionSpec = ContentIndexSpec['collections'][string]

export interface IndexedKey {
  /** Dot-separated for nested fields. */
  key: string
  /** `uuid` keys hold item ids of a reference field. */
  kind: CollectionSpec['values'][number]['kind']
  unique?: true
  /** A list field; it matches when one of its values fits. */
  multiple?: true
  /** A reference into a tree collection; also takes `{ "within": <ids> }`. */
  within?: true
}

/** A field of another or the same collection whose references to a deleted item are removed. */
export interface RemovedReference {
  collection: string
  field: string
}

export interface CollectionDescriptor extends FieldConstraints {
  name: string
  label?: string
  description?: string
  titleField: string
  publishable: boolean
  sortable: boolean
  parentField?: string
  slugField?: string
  dataSchema: Record<string, unknown>
  externalFields: string[]
  indexed: IndexedKey[]
  systemKeys: string[]
  sortKeys: string[]
  removedOnDelete: RemovedReference[]
  defaultValues?: Record<string, unknown>
}

interface SystemKey {
  key: string
  use: 'where' | 'sort' | 'both'
  when?: (spec: CollectionSpec) => boolean
}

const isTree = (spec: CollectionSpec) => spec.parentField !== undefined

const SYSTEM_KEYS: readonly SystemKey[] = [
  { key: '$id', use: 'both' },
  { key: '$createdAt', use: 'both' },
  { key: '$updatedAt', use: 'both' },
  { key: '$publishedAt', use: 'both', when: (spec) => spec.publishable },
  { key: '$within', use: 'where', when: isTree },
  { key: '$notWithin', use: 'where', when: isTree },
  {
    key: '$slugPath',
    use: 'where',
    when: (spec) => spec.slugField !== undefined,
  },
  { key: '$order', use: 'sort', when: (spec) => spec.sortable },
  { key: '$tree', use: 'sort', when: isTree },
]

const systemKeysOf = (spec: CollectionSpec, use: 'where' | 'sort') =>
  SYSTEM_KEYS.filter(
    (system) =>
      (system.use === use || system.use === 'both') &&
      (system.when?.(spec) ?? true),
  ).map((system) => system.key)

/** The `where` keys of the `references` that `keep` accepts. */
export function referenceKeys(
  references: readonly ReferenceFieldConstraint[],
  keep: (reference: ReferenceFieldConstraint) => boolean,
) {
  return new Set(
    references
      .filter((reference) => keep(reference))
      .map((reference) =>
        reference.path
          .split('.')
          .filter((segment) => segment !== '*')
          .join('.'),
      ),
  )
}

const treeReferenceKeys = (
  references: readonly ReferenceFieldConstraint[],
  registry: CollectionRegistry,
) =>
  referenceKeys(
    references,
    (reference) =>
      reference.collection !== undefined &&
      registry[reference.collection]?.parentField !== undefined,
  )

const indexedKeys = (spec: CollectionSpec, treeKeys: ReadonlySet<string>) =>
  spec.values.map(({ key, kind, unique, multiple }): IndexedKey => ({
    key,
    kind,
    ...(unique ? { unique: true } : {}),
    ...(multiple ? { multiple: true } : {}),
    ...(treeKeys.has(key) ? { within: true } : {}),
  }))

const removedOnDelete = (spec: ContentIndexSpec, name: string) =>
  Object.entries(spec.collections).flatMap(([collection, owner]) =>
    (owner.deleteRules ?? [])
      .filter((rule) => rule.target === name)
      .map((rule) => ({ collection, field: rule.field })),
  )

function projectCollection(
  collection: CollectionSchema,
  spec: ContentIndexSpec,
  registry: CollectionRegistry,
): CollectionDescriptor {
  const own = spec.collections[collection.name]!
  const { jsonSchema, ...fields } = projectFieldSchema(
    collection.fields,
    collectExternalFields(collection.fields),
  )
  const indexed = indexedKeys(
    own,
    treeReferenceKeys(fields.references, registry),
  )
  const defaults = projectDefaults(collection.defaultValues)
  return {
    name: collection.name,
    ...(collection.label === undefined ? {} : { label: collection.label }),
    ...(collection.description === undefined
      ? {}
      : { description: collection.description }),
    titleField: own.titleField,
    publishable: own.publishable,
    sortable: own.sortable,
    ...(own.parentField ? { parentField: own.parentField } : {}),
    ...(own.slugField ? { slugField: own.slugField } : {}),
    dataSchema: jsonSchema,
    ...fields,
    indexed,
    systemKeys: systemKeysOf(own, 'where'),
    sortKeys: [
      ...indexed
        .filter((entry) => !entry.multiple && entry.kind !== 'boolean')
        .map((entry) => entry.key),
      ...systemKeysOf(own, 'sort'),
    ],
    removedOnDelete: removedOnDelete(spec, collection.name),
    ...(defaults ? { defaultValues: defaults } : {}),
  }
}

/** Describes every collection once, from the index spec the backend syncs; derived from `registry` when left out. */
export function projectCollectionRegistry(
  registry: CollectionRegistry,
  spec: ContentIndexSpec = buildContentIndexSpec({
    collections: Object.values(registry),
  }),
) {
  return Object.values(registry).map((collection) =>
    projectCollection(collection, spec, registry),
  )
}
