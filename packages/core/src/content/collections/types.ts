import type * as z from 'zod'

import type {
  ItemReferenceValue,
  ReferenceTo,
  referencedCollection,
} from '#fields/reference/types.js'
import type { DocumentStatus } from '#gql/graphql.js'
import type { CollectionSchema } from '#schema/collection.js'
import type { IndexedValueOf } from '#schema/indexed.js'
import type { MetaPropsOf } from '#schema/type-utils.js'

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

type Names<
  C extends CollectionSchema,
  K extends 'parentField' | 'slugField',
> = [NonNullable<C[K]>] extends [never] ? false : true

type IsTree<C extends CollectionSchema> = Names<C, 'parentField'>

type SubtreeCondition<C extends CollectionSchema, K extends string> =
  TargetOf<C, K> extends infer T extends CollectionSchema
    ? IsTree<T> extends true
      ? { within: string }
      : never
    : never

/** Conditions on indexed fields (and `$id`) that must all hold; a multi-valued field matches when any of its values does, and `null` matches single-valued fields without a value. A reference into a tree collection also takes `within`, an item together with the items below it. */
export type CollectionWhere<C extends CollectionSchema> = {
  readonly [E in Entries<C> as E['key']]?:
    | CollectionCondition<E['value']>
    | (E['multiple'] extends true ? never : null)
    | SubtreeCondition<C, E['key']>
} & {
  readonly $id?: string | { eq?: string; in?: readonly string[] }
} & (IsTree<C> extends true
    ? {
        /** An item and every item below it. */
        readonly $within?: string
        /** Every item except an item and the items below it, e.g. the places an item may move to. */
        readonly $notWithin?: string
      }
    : unknown) &
  (Names<C, 'slugField'> extends true
    ? {
        /** Slug paths from the root down, such as `travel/islands`. */
        readonly $slugPath?: string | { eq?: string; in?: readonly string[] }
      }
    : unknown)

type FieldSortKey<C extends CollectionSchema> = {
  [
    E in Entries<C> as E['multiple'] extends true
      ? never
      : [E['value']] extends [boolean]
        ? never
        : E['key']
  ]: E
}

/** Indexed single-valued fields that are not booleans, plus the system orders; `$order` only for sortable collections, `$tree` (every item right before the items below it) only for trees. */
export type CollectionSortKey<C extends CollectionSchema> =
  | keyof FieldSortKey<C>
  | '$id'
  | '$createdAt'
  | '$updatedAt'
  | (NonNullable<C['sortable']> extends true ? '$order' : never)
  | (IsTree<C> extends true ? '$tree' : never)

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
  /** Where the item sits in a tree collection, live or draft as read; null outside trees. */
  tree: CollectionItemTree | null
}

export interface CollectionItemTree {
  /** The ids from the root down to the item, the item last. */
  ids: string[]
  /** The slugs from the root down, such as `travel/islands`; null without a slug field, and when an item on the way has no valid slug or is a live root whose parent is offline. */
  slugPath: string | null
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

type Head<P extends string> = P extends `${infer H}.${string}` ? H : P

type Below<P extends string, H extends string> = P extends `${H}.${infer R}`
  ? R
  : never

type Leaf<P extends string> = P extends `${string}.${string}` ? never : P

type TargetPaths<
  C extends CollectionSchema,
  K extends string,
  D extends unknown[],
> =
  TargetOf<C, K> extends infer T extends CollectionSchema
    ? `${K}.${PathsOf<T, ReferenceFieldKey<T>, D>}`
    : never

type AncestorsPath<C extends CollectionSchema, P extends string> =
  IsTree<C> extends true
    ? P extends ''
      ? '$ancestors'
      : `${P}.$ancestors`
    : never

type PathsBelow<
  C extends CollectionSchema,
  F extends string,
  D extends unknown[],
> =
  | F
  | (TargetOf<C, F> extends infer T extends CollectionSchema
      ? AncestorsPath<T, F>
      : never)
  | (D['length'] extends 2 ? never : TargetPaths<C, F, [...D, 0]>)

type PathsOf<
  C extends CollectionSchema,
  K extends string,
  D extends unknown[],
> = { [F in K]: PathsBelow<C, F, D> }[K]

/** References of the read fields `K` to expand, dot paths below them up to three hops, such as `category.parent`, and `$ancestors` after a path into a tree, or alone in a tree, for the items above. */
export type ExpandPath<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
> = PathsOf<C, K & ReferenceFieldKey<C>, []> | AncestorsPath<C, ''>

type Expanded<
  T extends CollectionSchema,
  V,
  E extends string,
> = V extends readonly (infer I)[]
  ? Expanded<T, I, E>[]
  : V extends ItemReferenceValue
    ? V & { item: ExpandedItemOf<T, CollectionFieldKey<T>, E> | null }
    : V

type ExpandedItemOf<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C>,
  E extends string,
> = [E] extends [never]
  ? CollectionItem<C, K>
  : Omit<CollectionItem<C, K>, 'data'> & {
      data: Omit<CollectionItem<C, K>['data'], Head<E>> & {
        [P in Head<E> & K]: TargetOf<C, P> extends infer T extends
          CollectionSchema
          ? Expanded<
              T,
              CollectionData<C>[P & keyof CollectionData<C>],
              Below<E, P>
            >
          : never
      }
    } & ('$ancestors' extends E
        ? {
            /** The items above in the tree, root first, with all their fields; items not readable are left out. */
            ancestors: CollectionItem<C>[]
          }
        : unknown)

/** An item whose references along the paths `E` carry the referenced item under `item`, null when it is not readable. */
export type ExpandedItem<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C>,
  E extends ExpandPath<C, K>,
> = ExpandedItemOf<C, K, E>

/** The `fields` of a collection's data shaped like component props: richtext rendered with its assets and links, asset and external fields resolved. */
export type ResolvedProps<
  C extends CollectionSchema,
  F extends CollectionFieldKey<C>,
> = MetaPropsOf<z.ZodObject<Pick<C['fields']['shape'], F>>>

type ReferencedItemOf<V> = V extends readonly (infer I)[]
  ? ReferencedItemOf<I>
  : V extends { item: infer N }
    ? NonNullable<N>
    : never

/** Fields of an item to shape like component props: its read fields, and dot paths into the items its expanded references carry, such as `author.avatar`. */
export type ItemResolvePath<
  C extends CollectionSchema,
  I extends { data: object },
> =
  | (keyof I['data'] & string)
  | {
      [P in keyof I['data'] & string]: ReferencedItemOf<
        I['data'][P]
      > extends infer N extends { data: object }
        ? TargetOf<C, P> extends infer T extends CollectionSchema
          ? `${P}.${ItemResolvePath<T, N>}`
          : never
        : never
    }[keyof I['data'] & string]

type WithReferencedProps<
  T extends CollectionSchema,
  V,
  R extends string,
> = V extends readonly (infer I)[]
  ? WithReferencedProps<T, I, R>[]
  : V extends { item: infer N }
    ? Omit<V, 'item'> & {
        item:
          | (NonNullable<N> extends infer M extends { data: object }
              ? ItemWithProps<T, M, R>
              : never)
          | Extract<N, null>
      }
    : V

/** An item whose fields along the paths `R` are shaped like component props, under `props` of the item that holds them. */
export type ItemWithProps<
  C extends CollectionSchema,
  I extends { data: object },
  R extends string,
> = [R] extends [never]
  ? I
  : Omit<I, 'data'> & {
      data: Omit<I['data'], Head<Exclude<R, Leaf<R>>>> & {
        [P in Head<Exclude<R, Leaf<R>>> & keyof I['data']]: TargetOf<
          C,
          P
        > extends infer T extends CollectionSchema
          ? WithReferencedProps<T, I['data'][P], Below<R, P>>
          : never
      }
    } & ([Leaf<R>] extends [never]
        ? unknown
        : { props: ResolvedProps<C, Leaf<R> & CollectionFieldKey<C>> })

/** Indexed top-level reference fields of `S` pointing at items of `C`. */
export type ReferrerFieldKey<
  S extends CollectionSchema,
  C extends CollectionSchema,
> = {
  [K in CollectionIndexedKey<S> & ReferenceFieldKey<S>]: TargetOf<
    S,
    K
  > extends infer T extends CollectionSchema
    ? T['name'] extends C['name']
      ? K
      : never
    : never
}[CollectionIndexedKey<S> & ReferenceFieldKey<S>]

/** One `referencedBy` read of `C`: the items of `collection` whose `field` points at a listed item. */
export interface CollectionReferrersRead<
  C extends CollectionSchema,
  S extends CollectionSchema = CollectionSchema,
  F extends CollectionFieldKey<S> = CollectionFieldKey<S>,
> {
  collection: S
  field: ReferrerFieldKey<S, C>
  /** Reads only these top-level fields of the referencing items. */
  fields?: readonly F[]
  orderBy?: CollectionSortKey<S>
  direction?: 'asc' | 'desc'
  /** At most 50. Defaults to 10. */
  first?: number
  /** Also reads the items pointing at an item below the listed one. */
  within?: IsTree<C> extends true ? boolean : never
}

/** The shape every `referencedBy` entry has, before it is checked against its collection. */
export interface ReferrersEntry {
  /** The referencing collection, or its name when the client resolves names through its `collections`. */
  collection: CollectionSchema | string
  field: string
  fields?: readonly string[]
  orderBy?: string
  direction?: 'asc' | 'desc'
  first?: number
  within?: boolean
}

type ReadFields<S extends CollectionSchema, R> = R extends {
  fields: readonly (infer F extends CollectionFieldKey<S>)[]
}
  ? F
  : CollectionFieldKey<S>

/** `referencedBy` entries checked against the collections they read. */
export type ReferencedBy<C extends CollectionSchema, R> = {
  [A in keyof R]: R[A] extends { collection: infer S extends CollectionSchema }
    ? CollectionReferrersRead<C, S, ReadFields<S, R[A]>>
    : never
}

/** `I` with the items each `referencedBy` entry of `R` read, under its alias; `I` itself without entries or with entries not known by alias. */
export type WithReferrers<I, R> = [R] extends [never]
  ? I
  : string extends keyof R
    ? I
    : I & {
        referencedBy: {
          [A in keyof R]: R[A] extends {
            collection: infer S extends CollectionSchema
          }
            ? CollectionItem<S, ReadFields<S, R[A]>>[]
            : never
        }
      }

export interface CollectionFindArgs<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
  E extends ExpandPath<C, K> = ExpandPath<C, K>,
  R extends Record<string, ReferrersEntry> = never,
> {
  where?: CollectionWhere<C>
  /** Reads only these top-level fields, e.g. to leave the body out of a teaser list. */
  fields?: readonly K[]
  /** References whose items to read in the same request, under each reference's `item`, and dot paths below them up to three hops (`category.parent`): live items for live reads, drafts otherwise. `$ancestors` after a path into a tree (`category.$ancestors`), or alone in a tree, reads the items above under `ancestors`. */
  expand?: readonly E[]
  /** Defaults to `$tree` in trees, `$order` in sortable collections and `$id` (creation order) otherwise; with `search` and no order, results come by relevance. */
  orderBy?: CollectionSortKey<C>
  direction?: 'asc' | 'desc'
  /** Fulltext search over the searchable fields; prefix matching on the last word. */
  search?: string
  /** Page size, at most 500. Defaults to 50. */
  first?: number
  /** `nextCursor` of the previous page. */
  after?: string | null
  /** Per alias, up to four reads of the items whose indexed reference field points at each listed item, e.g. a category's newest posts, in the same request; live items for live reads, drafts otherwise. With `within`, a tree's items also read those pointing at the items below them. Referring items carry no expanded references and are not paged. */
  referencedBy?: R & ReferencedBy<C, R>
}

export interface CollectionCountArgs<C extends CollectionSchema> {
  where?: CollectionWhere<C>
  search?: string
  /** Counting stops above this many matches. Defaults to 10,000. */
  cap?: number
}
