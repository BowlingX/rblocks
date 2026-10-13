import type {
  CollectionData,
  CollectionFieldKey,
  CollectionIndexedKey,
  ExpandedItem,
  ExpandEntry,
  ItemWithProps,
} from '#content/collections/types.js'
import type { Page } from '#content/page.js'
import type { CollectionSchema } from '#schema/collection.js'

import type { ItemReferenceValue } from '../reference/types.js'

/** Indexed top-level fields editors may filter by. */
export type EditableFilterKey<C extends CollectionSchema> = Exclude<
  CollectionIndexedKey<C>,
  `${string}.${string}`
>

type ElementOf<V> = V extends readonly (infer E)[] ? E : V

type FieldValue<C extends CollectionSchema, K> = ElementOf<
  NonNullable<CollectionData<C>[K & keyof CollectionData<C>]>
>

/** `null` or an empty list matches any value; a boolean filters only when `true`; references match any of the picked items. */
type FilterValue<C extends CollectionSchema, K> =
  FieldValue<C, K> extends infer V
    ? V extends boolean
      ? boolean
      : V extends ItemReferenceValue
        ? V[]
        : V | null
    : never

/** What a collection list stores: the query parts editors may change. */
export interface CollectionQueryValue<
  C extends CollectionSchema,
  W extends string,
  S extends string,
> {
  where?: { [K in W]?: FilterValue<C, K> }
  /** Whether a tree reference filter includes the chosen item's subtree; on unless false. */
  within?: { [K in W]?: boolean }
  orderBy?: S
  direction?: 'asc' | 'desc'
  first?: number
}

/** One listed item with its expanded references and its `resolve` fields under `props`. */
export type CollectionQueryItem<
  C extends CollectionSchema,
  F extends CollectionFieldKey<C>,
  E extends ExpandEntry<C, F>,
  R extends string,
> = ItemWithProps<C, ExpandedItem<C, F, E>, R>

export type CollectionQueryData<
  C extends CollectionSchema,
  F extends CollectionFieldKey<C>,
  E extends ExpandEntry<C, F>,
  R extends string,
> = Page<CollectionQueryItem<C, F, E, R>>
