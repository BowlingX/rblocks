import type * as z from 'zod'

import type { ItemReferenceValue } from '#fields/reference/types.js'
import type { DocumentStatus } from '#gql/graphql.js'
import type { CollectionSchema } from '#schema/collection.js'
import type { MetaPropsOf, WithStableItemIds } from '#schema/type-utils.js'

import type {
  ChoiceCondition,
  FieldCondition,
  FieldConditions,
  FieldSortKeys,
  IdCondition,
  IsSingle,
  Subtrees,
  TimeCondition,
  WhereGroups,
} from '../conditions.js'
import type { IndexEntries, Join, ReferenceEntries } from '../field-entries.js'

export type { FieldCondition as CollectionCondition } from '../conditions.js'

type Entries<C extends CollectionSchema> = IndexEntries<C['fields']>

export type CollectionData<C extends CollectionSchema> = z.output<C['fields']>

/** What a write of a client with `receipts: true` resolves to: the written item's id and its revision after the write. */
export type CollectionWriteReceipt = Pick<
  CollectionItem<CollectionSchema>,
  'id' | 'revision'
>

/** Item data a write accepts; defaults fill the rest. */
export type CollectionInput<C extends CollectionSchema> = z.input<C['fields']>

/** Keys of the fields marked `index`, dot-separated for nested fields. */
export type CollectionIndexedKey<C extends CollectionSchema> = Entries<C>['key']

/** Keys of the fields marked `index: 'unique'`, the keys upserts match items on. */
export type CollectionUniqueKey<C extends CollectionSchema> = Extract<
  Entries<C>,
  { unique: true }
>['key']

export interface CollectionImportOptions<C extends CollectionSchema> {
  /** A unique field; an item holding an input's value of it is patched instead of a new one added. */
  upsert?: CollectionUniqueKey<C>
  /** Top-level fields a patched item takes from its input. Defaults to the input's own keys. */
  fields?: readonly CollectionFieldKey<C>[]
}

export interface CollectionImportResult {
  /** The written item of each input, in order. */
  ids: string[]
  created: number
  updated: number
  /** Matched items the import left as they were. */
  unchanged: number
}

type Names<
  C extends CollectionSchema,
  K extends 'parentField' | 'slugField',
> = [NonNullable<C[K]>] extends [never] ? false : true

export type IsTree<C extends CollectionSchema> = Names<C, 'parentField'>

type IsPublishable<C extends CollectionSchema> =
  NonNullable<C['publishable']> extends true ? true : false

type SubtreeConditions<C extends CollectionSchema> = {
  [
    K in Entries<C>['key'] as TargetAt<C, K> extends infer T extends
      CollectionSchema
      ? IsTree<T> extends true
        ? K
        : never
      : never
  ]: {
    /** An item, or up to 50, and every item below them. */
    within: Subtrees
  }
}

type CollectionWhereFields<C extends CollectionSchema> = FieldConditions<
  C['fields'],
  SubtreeConditions<C>
> & {
  readonly $id?: IdCondition
  readonly $createdAt?: TimeCondition
  /** When the draft was last saved; publishing leaves it. */
  readonly $updatedAt?: TimeCondition
} & (IsPublishable<C> extends true
    ? {
        /** When the live item last changed; never-published drafts have none. */
        readonly $publishedAt?: FieldCondition<string | Date>
        /** Draft reads only: `draft` until first published, `published` while draft and live data agree, else `changed`. */
        readonly $status?: ChoiceCondition<DocumentStatus>
      }
    : unknown) &
  (IsTree<C> extends true
    ? {
        /** An item, or up to 50, and every item below them. */
        readonly $within?: Subtrees
        /** Every item except the given ones and the items below them. */
        readonly $notWithin?: Subtrees
      }
    : unknown) &
  (Names<C, 'slugField'> extends true
    ? {
        /** Slug paths from the root down, such as `travel/islands`. */
        readonly $slugPath?: FieldCondition<string>
      }
    : unknown)

/** Conditions on indexed fields, `$id` and timestamps that must all hold; list fields match when one value fits, `null` matches an empty single-valued field. */
export type CollectionWhere<C extends CollectionSchema> = WhereGroups<
  CollectionWhereFields<C>
>

/** Indexed single-valued non-boolean fields and system orders; `$tree` puts parents first, `$publishedAt` never-published drafts last ascending. */
export type CollectionSortKey<C extends CollectionSchema> =
  | FieldSortKeys<C['fields']>
  | '$id'
  | '$createdAt'
  | '$updatedAt'
  | (IsPublishable<C> extends true ? '$publishedAt' : never)
  | (NonNullable<C['sortable']> extends true ? '$order' : never)
  | (IsTree<C> extends true ? '$tree' : never)

export type CollectionFieldKey<C extends CollectionSchema> =
  keyof C['fields']['shape'] & string

export interface CollectionItem<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
> {
  id: string
  /** Only the read `fields` when a read names them. Array items carry no `__id`; key them by `item.__id ?? index`. */
  data: Pick<
    WithStableItemIds<C['fields'], CollectionData<C>>,
    K & keyof CollectionData<C>
  >
  /** Increases with every saved change; writes pass it to detect concurrent edits. */
  revision: number
  /** `draft` until first published, `published` while draft and live agree, `changed` otherwise. Always `draft` without a publish flow. */
  status: DocumentStatus
  /** Fractional order key in sortable collections: the live one on published reads, the draft one on draft reads. */
  orderIndex: string | null
  createdAt: string
  updatedAt: string
  publishedAt: string | null
  /** Position in a tree collection, live or draft as read; null outside trees. */
  tree: CollectionItemTree | null
}

export interface CollectionItemTree {
  /** Ids from the root down to the item itself. */
  ids: string[]
  /** Slugs from the root down, such as `travel/islands`; null without a slug field or when an item on the way lacks a valid slug or a live parent. */
  slugPath: string | null
}

type TargetAt<C extends CollectionSchema, K extends string> = Extract<
  ReferenceEntries<C['fields']>,
  { key: K }
>['target'] extends infer T
  ? T extends CollectionSchema
    ? T
    : T extends C['name']
      ? C
      : never
  : never

type WithTarget<
  C extends CollectionSchema,
  K extends string,
> = K extends unknown
  ? IsSingle<TargetAt<C, K>> extends true
    ? K
    : never
  : never

/** Dot-separated `reference` fields, through union branches only when they agree on the referenced collection. */
export type ReferenceFieldKey<C extends CollectionSchema> = WithTarget<
  C,
  ReferenceEntries<C['fields']>['key']
>

type Head<P extends string> = P extends `${infer H}.${string}` ? H : P

type Below<P extends string, H extends string> = P extends `${H}.${infer R}`
  ? R
  : never

type Leaf<P extends string> = P extends `${string}.${string}` ? never : P

interface ExpandHop<P extends string, T extends CollectionSchema> {
  path: P
  target: T
}

type HopsOf<
  C extends CollectionSchema,
  F extends string,
  P extends string,
  D extends unknown[],
> = F extends unknown
  ? TargetAt<C, F> extends infer T extends CollectionSchema
    ?
        | ExpandHop<Join<P, F>, T>
        | (D['length'] extends 2
            ? never
            : HopsOf<T, ReferenceFieldKey<T>, Join<P, F>, [...D, 0]>)
    : never
  : never

type Hops<C extends CollectionSchema, K extends CollectionFieldKey<C>> = HopsOf<
  C,
  Extract<ReferenceFieldKey<C>, K | `${K}.${string}`>,
  '',
  []
>

type AncestorsPaths<C extends CollectionSchema, H> =
  | (IsTree<C> extends true ? '$ancestors' : never)
  | (H extends ExpandHop<infer P, infer T>
      ? IsTree<T> extends true
        ? `${P}.$ancestors`
        : never
      : never)

/** References among `K` to expand, up to three hops such as `category.parent`; `$ancestors` reads a tree's items above. */
export type ExpandPath<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
> = Hops<C, K>['path'] | AncestorsPaths<C, Hops<C, K>>

type FieldsEntry<H> =
  H extends ExpandHop<infer P, infer T>
    ? { path: P; fields?: readonly CollectionFieldKey<T>[] }
    : never

/** An expand path, or one with the top-level `fields` to read from the items it reaches. */
export type ExpandEntry<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C> = CollectionFieldKey<C>,
> = ExpandPath<C, K> | FieldsEntry<Hops<C, K>>

type EntryPath<E> = E extends string
  ? E
  : E extends { path: infer P extends string }
    ? P
    : never

type Relative<E, P extends string> = P extends ''
  ? EntryPath<E>
  : Below<EntryPath<E>, P>

type EntryFields<E> = E extends { fields: readonly (infer F)[] } ? F : true

type FieldsAt<T extends CollectionSchema, P extends string, E> =
  Extract<E, P | { path: P }> extends infer N
    ? [N] extends [never]
      ? CollectionFieldKey<T>
      : true extends EntryFields<N>
        ? CollectionFieldKey<T>
        : (EntryFields<N> | Head<Exclude<Relative<E, P>, '$ancestors'>>) &
            CollectionFieldKey<T>
    : never

type HopsIn<C extends CollectionSchema, R extends string> = {
  [F in ReferenceFieldKey<C>]: [Extract<R, F | `${F}.${string}`>] extends [
    never,
  ]
    ? never
    : F
}[ReferenceFieldKey<C>]

type HasBelow<M, K extends string> = [
  Extract<keyof M, K | `${K}.${string}`>,
] extends [never]
  ? false
  : true

type WithResolvedProps<V, T, R extends string> = V extends { item: infer N }
  ? Omit<V, 'item'> & {
      item:
        | (NonNullable<N> extends infer I extends { data: object }
            ? T extends CollectionSchema
              ? ItemWithProps<T, I, R>
              : never
            : never)
        | Extract<N, null>
    }
  : V

type AtReference<V, X, Mode extends 'expand' | 'props'> = Mode extends 'props'
  ? X extends [infer T, infer R extends string]
    ? WithResolvedProps<V, T, R>
    : V
  : V extends ItemReferenceValue
    ? V & { item: X | null }
    : V

type MapReferences<
  V,
  Pos extends string,
  M,
  Mode extends 'expand' | 'props',
> = V extends readonly (infer I)[]
  ? MapReferences<I, Pos, M, Mode>[]
  : Pos extends keyof M
    ? AtReference<V, M[Pos], Mode>
    : V extends object
      ? {
          [Q in keyof V]: Q extends string
            ? HasBelow<M, Join<Pos, Q>> extends true
              ? MapReferences<V[Q], Join<Pos, Q>, M, Mode>
              : V[Q]
            : V[Q]
        }
      : V

type ExpandedAt<C extends CollectionSchema, P extends string, E> = {
  [F in HopsIn<C, Relative<E, P>>]: TargetAt<C, F> extends infer T extends
    CollectionSchema
    ? ExpandedItem<T, FieldsAt<T, Join<P, F>, E>, E, Join<P, F>>
    : never
}

/** An item whose references along `E` carry the referenced item under `item`; null when not readable. */
export type ExpandedItem<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C>,
  E,
  P extends string = '',
> = [Relative<E, P>] extends [never]
  ? CollectionItem<C, K>
  : Omit<CollectionItem<C, K>, 'data'> & {
      data: MapReferences<
        CollectionItem<C, K>['data'],
        '',
        ExpandedAt<C, P, E>,
        'expand'
      >
    } & ('$ancestors' extends Relative<E, P>
        ? {
            /** The items above in the tree, root first, with the same fields; unreadable ones are left out. */
            ancestors: CollectionItem<C, K>[]
          }
        : unknown)

/** Fields `F` shaped like component props, with richtext, asset and external fields resolved. */
export type ResolvedProps<
  C extends CollectionSchema,
  F extends CollectionFieldKey<C>,
> = MetaPropsOf<z.ZodObject<Pick<C['fields']['shape'], F>>>

type ValueAt<V, S extends string> = V extends readonly (infer I)[]
  ? ValueAt<I, S>
  : V extends object
    ? S extends `${infer H}.${infer R}`
      ? H extends keyof V
        ? ValueAt<V[H], R>
        : never
      : S extends keyof V
        ? V[S]
        : never
    : never

type ReferencedItemOf<V> = V extends readonly (infer I)[]
  ? ReferencedItemOf<I>
  : V extends { item: infer N }
    ? NonNullable<N>
    : never

type PathsThrough<T, N, F extends string> = N extends { data: object }
  ? T extends CollectionSchema
    ? `${F}.${ItemResolvePath<T, N>}`
    : never
  : never

/** Read fields to shape like component props, and dot paths into expanded items such as `author.avatar`. */
export type ItemResolvePath<
  C extends CollectionSchema,
  I extends { data: object },
> =
  | (keyof I['data'] & string)
  | {
      [F in ReferenceFieldKey<C>]: PathsThrough<
        TargetAt<C, F>,
        ReferencedItemOf<ValueAt<I['data'], F>>,
        F
      >
    }[ReferenceFieldKey<C>]

type PropsAt<C extends CollectionSchema, R extends string> = {
  [F in HopsIn<C, Exclude<R, Leaf<R>>>]: [TargetAt<C, F>, Below<R, F>]
}

/** An item whose fields along `R` are shaped like component props under `props` of their item. */
export type ItemWithProps<
  C extends CollectionSchema,
  I extends { data: object },
  R extends string,
> = [R] extends [never]
  ? I
  : Omit<I, 'data'> & {
      data: MapReferences<I['data'], '', PropsAt<C, R>, 'props'>
    } & ([Leaf<R>] extends [never]
        ? unknown
        : { props: ResolvedProps<C, Leaf<R> & CollectionFieldKey<C>> })

/** Shapes the items' fields, or those along `paths`, like component props under `props`. */
export type CollectionItemsResolve<C extends CollectionSchema> = <
  I extends { id: string; data: object },
  const R extends ItemResolvePath<C, I> = ItemResolvePath<C, I> &
    keyof I['data'],
>(
  items: readonly I[],
  paths?: readonly R[],
) => Promise<ItemWithProps<C, I, R>[]>

/** Indexed reference fields of `S` pointing at items of `C`, dot-separated for nested ones. */
export type ReferrerFieldKey<
  S extends CollectionSchema,
  C extends CollectionSchema,
> = {
  [K in CollectionIndexedKey<S> & ReferenceFieldKey<S>]: TargetAt<
    S,
    K
  >['name'] extends C['name']
    ? K
    : never
}[CollectionIndexedKey<S> & ReferenceFieldKey<S>]

/** One `referencedBy` read: the items of `collection` whose `field` points at a listed item. */
export interface CollectionReferrersRead<
  C extends CollectionSchema,
  S extends CollectionSchema = CollectionSchema,
  F extends CollectionFieldKey<S> = CollectionFieldKey<S>,
> {
  collection: S
  field: ReferrerFieldKey<S, C>
  /** Reads only these top-level fields. */
  fields?: readonly F[]
  orderBy?: CollectionSortKey<S>
  direction?: 'asc' | 'desc'
  /** At most 50. Defaults to 10. */
  first?: number
  /** Also reads the items pointing at an item below the listed one. */
  within?: IsTree<C> extends true ? boolean : never
}

/** A `referencedBy` entry before it is checked against its collection. */
export interface ReferrersEntry {
  /** The referencing collection, or its name in the client's `collections`. */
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

/** `I` with the items of each `referencedBy` alias of `R`; `I` itself when no alias is known. */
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
  E extends ExpandEntry<C, K> = ExpandEntry<C, K>,
  R extends Record<string, ReferrersEntry> = never,
> {
  where?: CollectionWhere<C>
  /** Reads only these top-level fields. */
  fields?: readonly K[]
  /** References whose items come along under `item`, up to three hops, optionally with the `fields` to read; `$ancestors` reads a tree's items above with the same `fields`. */
  expand?: readonly E[]
  /** Defaults to `$tree` in trees, `$order` in sortable collections, else `$id`; a `search` without it orders by relevance. */
  orderBy?: CollectionSortKey<C>
  direction?: 'asc' | 'desc'
  /** Fulltext search; the last word matches as a prefix. */
  search?: string
  /** Page size, at most 500. Defaults to 50. */
  first?: number
  /** `nextCursor` of the previous page. */
  after?: string | null
  /** Skips this many items instead of `after`, at most 10,000. */
  offset?: number
  /** Up to four aliased reads of the items whose indexed reference points at each listed item; unpaged and unexpanded. */
  referencedBy?: R & ReferencedBy<C, R>
}

export interface CollectionCountArgs<C extends CollectionSchema> {
  where?: CollectionWhere<C>
  search?: string
  /** Counting stops above this many matches. Defaults to 10,000. */
  cap?: number
}
