import type {
  CollectionData,
  CollectionFieldKey,
  CollectionIndexedKey,
  ExpandedItem,
  ExpandPath,
  ItemWithProps,
} from '#content/collections/types.js'
import type { Page } from '#content/page.js'
import type { CollectionSchema } from '#schema/collection.js'

/** Indexed top-level fields of a collection that editors of a list may filter by. */
export type EditableFilterKey<C extends CollectionSchema> = Exclude<
  CollectionIndexedKey<C>,
  `${string}.${string}`
>

type ElementOf<V> = V extends readonly (infer E)[] ? E : V

type FieldValue<C extends CollectionSchema, K> = ElementOf<
  NonNullable<CollectionData<C>[K & keyof CollectionData<C>]>
>

/** A filter as editors store it: an option or a referenced item, `null` for any; a boolean `true` keeps the items where the field is true. */
type FilterValue<C extends CollectionSchema, K> =
  FieldValue<C, K> extends infer V
    ? V extends boolean
      ? boolean
      : V | null
    : never

/** What a collection list stores: the parts of the query its editors may change. */
export interface CollectionQueryValue<
  C extends CollectionSchema,
  W extends string,
  S extends string,
> {
  where?: { [K in W]?: FilterValue<C, K> }
  /** Whether a filter on a reference into a tree keeps the items below the chosen one too; on unless false. */
  within?: { [K in W]?: boolean }
  orderBy?: S
  direction?: 'asc' | 'desc'
  first?: number
}

/** One listed item: its read fields, the items of its expanded references, and its `resolve` fields shaped like component props under `props` of the item holding them. */
export type CollectionQueryItem<
  C extends CollectionSchema,
  F extends CollectionFieldKey<C>,
  E extends ExpandPath<C, F>,
  R extends string,
> = ItemWithProps<C, ExpandedItem<C, F, E>, R>

/** What a collection list resolves to: one page of items. */
export type CollectionQueryData<
  C extends CollectionSchema,
  F extends CollectionFieldKey<C>,
  E extends ExpandPath<C, F>,
  R extends string,
> = Page<CollectionQueryItem<C, F, E, R>>
