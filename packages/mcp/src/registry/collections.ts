import type { CollectionRegistry, CollectionSchema } from '@rblocks/core/schema'

import {
  buildContentIndexSpec,
  type CollectionKeys,
  type ContentIndexSpec,
  describeCollectionKeys,
} from '@rblocks/core/cms/index-spec'
import { collectExternalFields } from '@rblocks/core/schema'

import type { FieldConstraints } from './field-constraints.js'
import type { ReferenceFieldConstraint } from './reference-fields.js'

import { projectFieldSchema } from './field-constraints.js'
import { projectDefaults } from './project-schema.js'

export interface CollectionDescriptor
  extends
    FieldConstraints,
    Omit<CollectionKeys, 'upsertKeys' | 'deletesSubtree'> {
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
  defaultValues?: Record<string, unknown>
}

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

function projectCollection(
  collection: CollectionSchema,
  spec: ContentIndexSpec,
): CollectionDescriptor {
  const own = spec.collections[collection.name]!
  const { jsonSchema, ...fields } = projectFieldSchema(
    collection.fields,
    collectExternalFields(collection.fields),
  )
  const { indexed, systemKeys, sortKeys, removedOnDelete } =
    describeCollectionKeys(collection, spec)!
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
    systemKeys,
    sortKeys,
    removedOnDelete,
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
    projectCollection(collection, spec),
  )
}
