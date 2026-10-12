import * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'
import type { Indexed, IndexFlag, WithIndex } from '#schema/indexed.js'
import type { BaseFieldMeta, IndexableFieldMeta } from '#schema/types.js'

import { createCustomField } from '#schema'
import { uuidSchema } from '#utils/uuid'

import type { BuiltinControls } from '../controls/index.js'

import {
  ITEM_CONTROL_NAME,
  ITEM_LIST_CONTROL_NAME,
  ITEM_REFERENCE_SCHEMA_ID,
} from './control-names.js'

export type ReferenceFieldOptions = Omit<BaseFieldMeta, 'yjs'> &
  Pick<IndexableFieldMeta, 'index'>

const referenceCustomField = createCustomField<BuiltinControls>()

function itemReferenceSchema<const TName extends string>(collection: TName) {
  return z
    .object({
      $item: z.literal(true),
      collection: z.literal(collection),
      id: uuidSchema,
    })
    .meta({ id: `${ITEM_REFERENCE_SCHEMA_ID}_${collection}` })
}

type ItemReferenceSchema<TName extends string> = ReturnType<
  typeof itemReferenceSchema<TName>
>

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
>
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
>
export function reference(
  collection: CollectionSchema,
  options: ReferenceFieldOptions & { multiple?: boolean } = {},
): z.ZodType {
  const { multiple, ...meta } = options
  const value = itemReferenceSchema(collection.name)
  const control = { options: { collection: collection.name } }

  if (multiple) {
    return referenceCustomField(value.array().default([]), {
      ...meta,
      control: { name: ITEM_LIST_CONTROL_NAME, ...control },
    })
  }
  return referenceCustomField(value.nullable().default(null), {
    ...meta,
    control: { name: ITEM_CONTROL_NAME, ...control },
  })
}
