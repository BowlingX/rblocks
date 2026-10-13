import { memoize } from 'es-toolkit'
import * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'
import type { Indexed, IndexFlag, WithIndex } from '#schema/indexed.js'
import type { BaseFieldMeta, IndexableFieldMeta } from '#schema/types.js'

import { createCustomField } from '#schema'
import { uuidSchema } from '#utils/uuid'

import type { BuiltinControls } from '../controls/index.js'
import type { ReferenceTo } from './types.js'

import {
  ITEM_CONTROL_NAME,
  ITEM_LIST_CONTROL_NAME,
  ITEM_REFERENCE_SCHEMA_ID,
} from './control-names.js'
import { registerReferenceTarget } from './targets.js'

export type ReferenceFieldOptions = Omit<BaseFieldMeta, 'yjs'> &
  Pick<IndexableFieldMeta, 'index'> & {
    /** `'remove'` nulls the reference, or drops it from a list, once its item is deleted, even after a restore; top-level collection fields only. */
    onDelete?: 'remove'
  }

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

type NameOf<T extends CollectionSchema | string> = T extends CollectionSchema
  ? T['name']
  : T & string

/** A reference to an item of `collection`, stored as `{ $item: true, collection, id }`; a collection references its own items by name. */
export function reference<
  const T extends CollectionSchema | string,
  const TIndex extends IndexFlag = undefined,
>(
  collection: T,
  options?: WithIndex<ReferenceFieldOptions, TIndex> & { multiple?: false },
): Indexed<
  z.ZodDefault<z.ZodNullable<ItemReferenceSchema<NameOf<T>>>>,
  TIndex,
  string
> &
  ReferenceTo<T>
export function reference<
  const T extends CollectionSchema | string,
  const TIndex extends IndexFlag = undefined,
>(
  collection: T,
  options: WithIndex<ReferenceFieldOptions, TIndex> & {
    multiple: true
    /** The most items editors may pick; longer lists fail validation. */
    maxItems?: number
  },
): Indexed<
  z.ZodDefault<z.ZodArray<ItemReferenceSchema<NameOf<T>>>>,
  TIndex,
  string
> &
  ReferenceTo<T>
export function reference(
  collection: CollectionSchema | string,
  options: ReferenceFieldOptions & {
    multiple?: boolean
    maxItems?: number
  } = {},
): z.ZodType {
  const { multiple, maxItems, onDelete, ...meta } = options
  const name = typeof collection === 'string' ? collection : collection.name
  const value = itemReferenceSchema(name)
  const target = { collection: name, ...(onDelete && { onDelete }) }
  const list =
    maxItems === undefined ? value.array() : value.array().max(maxItems)
  const field: z.ZodType = multiple
    ? referenceCustomField(list.default([]), {
        labelPosition: 'top',
        ...meta,
        control: {
          name: ITEM_LIST_CONTROL_NAME,
          options: { ...target, maxItems },
        },
      })
    : referenceCustomField(value.nullable().default(null), {
        ...meta,
        control: { name: ITEM_CONTROL_NAME, options: target },
      })
  registerReferenceTarget(field, collection)
  return field
}
