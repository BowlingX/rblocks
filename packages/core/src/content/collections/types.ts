import type * as z from 'zod'

import type {
  ItemReferenceValue,
  ReferenceTo,
  referencedCollection,
} from '#fields/reference/types.js'
import type { DocumentStatus } from '#gql/graphql.js'
import type { CollectionSchema } from '#schema/collection.js'
import type { IndexedValueOf } from '#schema/indexed.js'

type Join<P extends string, K extends string> = P extends '' ? K : `${P}.${K}`

type Unwrapped<T> = T extends
  | z.ZodOptional<infer I>
  | z.ZodNullable<infer I>
  | z.ZodDefault<infer I>
  | z.ZodPrefault<infer I>
  | z.ZodReadonly<infer I>
  | z.ZodCatch<infer I>
  | z.ZodNonOptional<infer I>
  ? I
  : never

interface IndexEntry<K extends string, V, M extends boolean> {
  key: K
  value: V
  multiple: M
}

type IsList<T> =
  NonNullable<z.output<T & z.ZodType>> extends readonly unknown[] ? true : false

type EntriesOf<
  T,
  P extends string,
  M extends boolean,
  D extends unknown[],
> = D['length'] extends 6
  ? never
  : [IndexedValueOf<T>] extends [never]
    ? [Unwrapped<T>] extends [never]
      ? T extends z.ZodArray<infer E>
        ? EntriesOf<E, P, true, [...D, 0]>
        : T extends z.ZodObject<infer S>
          ? {
              [K in keyof S & string]: EntriesOf<S[K], Join<P, K>, M, [...D, 0]>
            }[keyof S & string]
          : T extends z.ZodDiscriminatedUnion<infer O> | z.ZodUnion<infer O>
            ? EntriesOf<O[number], P, M, [...D, 0]>
            : never
      : EntriesOf<Unwrapped<T>, P, M, D>
    : IndexEntry<P, IndexedValueOf<T>, IsList<T> extends true ? true : M>

type Entries<C extends CollectionSchema> =
  EntriesOf<C['fields'], '', false, []> extends infer E extends IndexEntry<
    string,
    unknown,
    boolean
  >
    ? E
    : never

/** Item data as the collection's schema outputs it. */
export type CollectionData<C extends CollectionSchema> = z.output<C['fields']>

/** Item data a write accepts; defaults fill the rest. */
export type CollectionInput<C extends CollectionSchema> = z.input<C['fields']>

/** Keys of the fields marked `index`, dot-separated for nested fields. */
export type CollectionIndexedKey<C extends CollectionSchema> = Entries<C>['key']

type RangeConditions<V> = [V] extends [boolean]
  ? unknown
  : { gt?: V; gte?: V; lt?: V; lte?: V }

/** A value to match, or comparisons that must all hold; booleans take `eq` and `in` only, `in` takes up to 500 values. */
export type CollectionCondition<V> =
  | V
  | ({ eq?: V; in?: readonly V[] } & RangeConditions<V>)

/** Conditions on indexed fields (and `$id`) that must all hold; a multi-valued field matches when any of its values does, and `null` matches single-valued fields without a value. */
export type CollectionWhere<C extends CollectionSchema> = {
  readonly [E in Entries<C> as E['key']]?:
    | CollectionCondition<E['value']>
    | (E['multiple'] extends true ? never : null)
} & {
  readonly $id?: string | { eq?: string; in?: readonly string[] }
}

type FieldSortKey<C extends CollectionSchema> = {
  [
    E in Entries<C> as E['multiple'] extends true
      ? never
      : [E['value']] extends [boolean]
        ? never
        : E['key']
  ]: E
}

/** Indexed single-valued fields that are not booleans, plus the system orders; `$order` only for sortable collections. */
export type CollectionSortKey<C extends CollectionSchema> =
  | keyof FieldSortKey<C>
  | '$id'
  | '$createdAt'
  | '$updatedAt'
  | (NonNullable<C['sortable']> extends true ? '$order' : never)

/** Top-level field keys of a collection. */
export type CollectionFieldKey<C extends CollectionSchema> =
  keyof C['fields']['shape'] & string

export interface CollectionItem<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
> {
  id: string
  /** The item's data; only the read `fields` when a read names them. */
  data: Pick<CollectionData<C>, K & keyof CollectionData<C>>
  /** Increases with every saved change; writes pass it to detect concurrent edits. */
  revision: number
  /** `draft` until first published, `published` while draft and live agree, `changed` otherwise. Always `draft` without a publish flow. */
  status: DocumentStatus
  /** Fractional order key in sortable collections. */
  orderIndex: string | null
  createdAt: string
  updatedAt: string
  publishedAt: string | null
}

type FieldSchema<
  C extends CollectionSchema,
  K extends string,
> = C['fields']['shape'][K]

type TargetOf<
  C extends CollectionSchema,
  K extends string,
> = typeof referencedCollection extends keyof FieldSchema<C, K>
  ? FieldSchema<C, K> extends ReferenceTo<infer T>
    ? T extends CollectionSchema
      ? T
      : T extends C['name']
        ? C
        : never
    : never
  : never

/** Top-level fields of a collection built with `reference`. */
export type ReferenceFieldKey<C extends CollectionSchema> = {
  [K in CollectionFieldKey<C>]: [TargetOf<C, K>] extends [never] ? never : K
}[CollectionFieldKey<C>]

type Expanded<T extends CollectionSchema, V> = V extends readonly (infer E)[]
  ? Expanded<T, E>[]
  : V extends ItemReferenceValue
    ? V & { item: CollectionItem<T> | null }
    : V

/** An item whose reference fields `E` carry the referenced item under `item`, null when it is not readable. */
export type ExpandedItem<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C>,
  E extends K,
> = [E] extends [never]
  ? CollectionItem<C, K>
  : Omit<CollectionItem<C, K>, 'data'> & {
      data: Omit<CollectionItem<C, K>['data'], E> & {
        [P in E]: Expanded<
          TargetOf<C, P>,
          CollectionData<C>[P & keyof CollectionData<C>]
        >
      }
    }

export interface CollectionFindArgs<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
  E extends K & ReferenceFieldKey<C> = K & ReferenceFieldKey<C>,
> {
  where?: CollectionWhere<C>
  /** Reads only these top-level fields, e.g. to leave the body out of a teaser list. */
  fields?: readonly K[]
  /** Reference fields whose items to read in the same request, under each reference's `item`: live items for live reads, drafts otherwise. */
  expand?: readonly E[]
  /** Defaults to `$order` in sortable collections and `$id` (creation order) otherwise; with `search` and no order, results come by relevance. */
  orderBy?: CollectionSortKey<C>
  direction?: 'asc' | 'desc'
  /** Fulltext search over the searchable fields; prefix matching on the last word. */
  search?: string
  /** Page size, at most 500. Defaults to 50. */
  first?: number
  /** `nextCursor` of the previous page. */
  after?: string | null
}

export interface CollectionCountArgs<C extends CollectionSchema> {
  where?: CollectionWhere<C>
  search?: string
  /** Counting stops above this many matches. Defaults to 10,000. */
  cap?: number
}
