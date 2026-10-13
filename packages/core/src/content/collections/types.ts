import type * as z from 'zod'

import type {
  ItemReferenceValue,
  ReferenceTo,
  referencedCollection,
} from '#fields/reference/types.js'
import type { DocumentStatus } from '#gql/graphql.js'
import type { CollectionSchema } from '#schema/collection.js'
import type { MetaPropsOf } from '#schema/type-utils.js'

import type {
  FieldCondition,
  FieldConditions,
  FieldSortKeys,
  IdCondition,
  IndexEntries,
  TimeCondition,
  WhereGroups,
} from '../conditions.js'

export type { FieldCondition as CollectionCondition } from '../conditions.js'

type Entries<C extends CollectionSchema> = IndexEntries<C['fields']>

export type CollectionData<C extends CollectionSchema> = z.output<C['fields']>

/** Item data a write accepts; defaults fill the rest. */
export type CollectionInput<C extends CollectionSchema> = z.input<C['fields']>

/** Keys of the fields marked `index`, dot-separated for nested fields. */
export type CollectionIndexedKey<C extends CollectionSchema> = Entries<C>['key']

type Names<
  C extends CollectionSchema,
  K extends 'parentField' | 'slugField',
> = [NonNullable<C[K]>] extends [never] ? false : true

type IsTree<C extends CollectionSchema> = Names<C, 'parentField'>

type IsPublishable<C extends CollectionSchema> =
  NonNullable<C['publishable']> extends true ? true : false

type Subtrees = string | readonly string[]

type SubtreeConditions<C extends CollectionSchema> = {
  [
    K in Entries<C>['key'] as TargetOf<C, K> extends infer T extends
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
        readonly $publishedAt?: TimeCondition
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

/** Conditions on indexed fields, `$id` and item timestamps that must all hold, with `$or` and `$not` one level deep; list fields match when one value fits, `null` matches an empty single-valued field, tree references take `within`. */
export type CollectionWhere<C extends CollectionSchema> = WhereGroups<
  CollectionWhereFields<C>
>

/** Indexed single-valued non-boolean fields and system orders; `$publishedAt` in publishable collections (never-published drafts last ascending), `$order` in sortable ones, `$tree` (parents first) in trees. */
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
  /** Only the read `fields` when a read names them. */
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
  /** Position in a tree collection, live or draft as read; null outside trees. */
  tree: CollectionItemTree | null
}

export interface CollectionItemTree {
  /** Ids from the root down to the item itself. */
  ids: string[]
  /** Slugs from the root down, such as `travel/islands`; null without a slug field or when an item on the way lacks a valid slug or a live parent. */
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

/** References among `K` to expand, up to three hops (`category.parent`), and `$ancestors` for a tree's items above. */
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
            /** The items above in the tree, root first; unreadable ones are left out. */
            ancestors: CollectionItem<C>[]
          }
        : unknown)

/** An item whose references along `E` carry the referenced item under `item`; null when not readable. */
export type ExpandedItem<
  C extends CollectionSchema,
  K extends CollectionFieldKey<C>,
  E extends ExpandPath<C, K>,
> = ExpandedItemOf<C, K, E>

/** Fields `F` shaped like component props, with richtext, asset and external fields resolved. */
export type ResolvedProps<
  C extends CollectionSchema,
  F extends CollectionFieldKey<C>,
> = MetaPropsOf<z.ZodObject<Pick<C['fields']['shape'], F>>>

type ReferencedItemOf<V> = V extends readonly (infer I)[]
  ? ReferencedItemOf<I>
  : V extends { item: infer N }
    ? NonNullable<N>
    : never

/** Read fields to shape like component props, and dot paths into expanded items such as `author.avatar`. */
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

/** An item whose fields along `R` are shaped like component props under `props` of their item. */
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
  E extends ExpandPath<C, K> = ExpandPath<C, K>,
  R extends Record<string, ReferrersEntry> = never,
> {
  where?: CollectionWhere<C>
  /** Reads only these top-level fields. */
  fields?: readonly K[]
  /** References to read along under each reference's `item`, up to three hops (`category.parent`); `$ancestors` reads a tree's items above. */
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
  /** Skips this many items instead of `after`, at most 10,000, e.g. for numbered pages. */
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
