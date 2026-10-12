import { memoize } from 'es-toolkit'
import * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'
import type { Indexed, IndexFlag, WithIndex } from '#schema/indexed.js'
import type { BaseFieldMeta, IndexableFieldMeta } from '#schema/types.js'

import { createCustomField } from '#schema'
import { walkZodWrappers } from '#schema/schema-utils.js'
import { uuidSchema } from '#utils/uuid'

import type { BuiltinControls } from '../controls/index.js'
import type { ReferenceTo } from './types.js'

import {
  ITEM_CONTROL_NAME,
  ITEM_LIST_CONTROL_NAME,
  ITEM_REFERENCE_SCHEMA_ID,
} from './control-names.js'

export type ReferenceFieldOptions = Omit<BaseFieldMeta, 'yjs'> &
  Pick<IndexableFieldMeta, 'index'>

const referenceCustomField = createCustomField<BuiltinControls>()

function createItemReferenceSchema<const TName extends string>(
  collection: TName,
) {
  return z
    .object({
      $item: z.literal(true),
      collection: z.literal(collection),
      id: uuidSchema,
    })
    .meta({ id: `${ITEM_REFERENCE_SCHEMA_ID}_${collection}` })
}

type ItemReferenceSchema<TName extends string> = ReturnType<
  typeof createItemReferenceSchema<TName>
>

const itemReferenceSchema = memoize(createItemReferenceSchema)

const targets = new WeakMap<z.ZodType, CollectionSchema>()

/** The collection a field built with `reference` points at; undefined for other fields. */
export function referenceTarget(field: z.ZodType) {
  return walkZodWrappers(field, (current) => targets.get(current)).result
}

/**
 * A reference to an item of `collection`, picked from its drafts in the
 * editor. Stores `{ $item: true, collection, id }` (or an array of those with
 * `multiple`); the reference index tracks it, so deleting the item shows where
 * it is used, and pickers show items that no longer exist as missing.
 */
export function reference<
  C extends CollectionSchema,
  const TIndex extends IndexFlag = undefined,
>(
  collection: C,
  options?: WithIndex<ReferenceFieldOptions, TIndex> & { multiple?: false },
): Indexed<
  z.ZodDefault<z.ZodNullable<ItemReferenceSchema<C['name']>>>,
  TIndex,
  string
> &
  ReferenceTo<C>
export function reference<
  C extends CollectionSchema,
  const TIndex extends IndexFlag = undefined,
>(
  collection: C,
  options: WithIndex<ReferenceFieldOptions, TIndex> & { multiple: true },
): Indexed<
  z.ZodDefault<z.ZodArray<ItemReferenceSchema<C['name']>>>,
  TIndex,
  string
> &
  ReferenceTo<C>
export function reference(
  collection: CollectionSchema,
  options: ReferenceFieldOptions & { multiple?: boolean } = {},
): z.ZodType {
  const { multiple, ...meta } = options
  const value = itemReferenceSchema(collection.name)
  const target = { collection: collection.name }
  const field: z.ZodType = multiple
    ? referenceCustomField(value.array().default([]), {
        ...meta,
        control: { name: ITEM_LIST_CONTROL_NAME, options: target },
      })
    : referenceCustomField(value.nullable().default(null), {
        ...meta,
        control: { name: ITEM_CONTROL_NAME, options: target },
      })
  targets.set(field, collection)
  return field
}
