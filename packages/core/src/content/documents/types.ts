import type * as z from 'zod'

import type { VariantContext } from '#cms/static/variant-context.js'
import type { DocumentStatus } from '#gql/graphql.js'
import type { CollectionSchema } from '#schema/collection.js'
import type { DocumentTypeRegistry } from '#schema/document.js'
import type { MetaPropsOf } from '#schema/type-utils.js'

import type { IsTree } from '../collections/types.js'
import type {
  FieldCondition,
  FieldConditions,
  FieldSortKeys,
  IdCondition,
  IsSingle,
  Subtrees,
  TimeCondition,
  WhereGroups,
} from '../conditions.js'
import type { IndexEntries, ReferenceEntries } from '../field-entries.js'
import type { Page } from '../page.js'

export type DocumentMetas = Readonly<Record<string, z.ZodObject>>

export type MetasOf<R extends DocumentTypeRegistry> = {
  [K in keyof R & string]: R[K]['meta']
}

export type DocumentTypeKey<M extends DocumentMetas> = keyof M & string

/** Top-level meta fields every type of `T` has. */
export type DocumentFieldKey<
  M extends DocumentMetas,
  T extends DocumentTypeKey<M> = DocumentTypeKey<M>,
> = keyof M[T]['shape'] & string

export interface DocumentItemVariant {
  id: string
  name: string
  /** When its window opens; null for always. */
  startAt: string | null
  /** When its window closes; null for never. */
  endAt: string | null
}

export interface DocumentTree {
  /** Document ids from the topmost page down to the page itself; folders are skipped. */
  ids: string[]
  /** Slugs from the top down, such as `about/team`; empty for the homepage. */
  slugPath: string
}

type DataOf<S extends z.ZodObject, F extends string> = string extends F
  ? z.output<S>
  : Pick<z.output<S>, F & keyof z.output<S>>

/** A page showing the variant the read picks; `type` narrows `data`. */
export type DocumentItem<
  M extends DocumentMetas,
  T extends DocumentTypeKey<M> = DocumentTypeKey<M>,
  F extends string = string,
> = T extends unknown
  ? {
      /** The document id, as page links store it. */
      id: string
      type: T
      name: string
      /** Meta of the variant shown, with defaults; only the read `fields` when a read names them. */
      data: DataOf<M[T], F>
      variant: DocumentItemVariant
      /** Of the variant shown. */
      status: DocumentStatus
      createdAt: string
      /** The last draft write of the variant shown. */
      updatedAt: string
      /** When the variant shown was last published; null for never-published drafts. */
      publishedAt: string | null
      tree: DocumentTree
    }
  : never

type MetaSubtrees<S> = {
  [
    K in IndexEntries<S>['key'] as Extract<
      ReferenceEntries<S>,
      { key: K }
    >['target'] extends infer C extends CollectionSchema
      ? IsTree<C> extends true
        ? K
        : never
      : never
  ]: {
    /** An item, or up to 50, and every item below them. */
    within: Subtrees
  }
}

type DocumentWhereFields<M extends DocumentMetas, T extends string> = {
  readonly $id?: IdCondition
  /** Narrows `type` and `data` to the types named in a value, `eq` or `in`; null matches pages without a type. */
  readonly $type?:
    | T
    | {
        eq?: T
        in?: readonly T[]
        ne?: DocumentTypeKey<M>
        notIn?: readonly DocumentTypeKey<M>[]
        exists?: boolean
      }
    | null
  /** Slug paths from the top down, such as `about/team`; slashes around them are ignored. */
  readonly $slugPath?: FieldCondition<string>
  /** Document id of the page directly above, or null for the top level; folders are transparent. */
  readonly $parent?: string | null | { eq?: string; in?: readonly string[] }
  /** A page, or up to 50, and every page below them. */
  readonly $within?: Subtrees
  /** Every page except the given ones and the pages below them. */
  readonly $notWithin?: Subtrees
  readonly $createdAt?: TimeCondition
  /** The last draft write of the variant shown. */
  readonly $updatedAt?: TimeCondition
  /** When the variant shown was last published; never-published drafts have none. */
  readonly $publishedAt?: FieldCondition<string | Date>
} & (IsSingle<T> extends true
  ? FieldConditions<M[T], MetaSubtrees<M[T]>>
  : unknown)

/** Conditions on pages that must all hold, with `$or` and `$not` one level deep. */
export type DocumentWhere<
  M extends DocumentMetas,
  T extends DocumentTypeKey<M> = DocumentTypeKey<M>,
> = WhereGroups<DocumentWhereFields<M, T>>

/** `$tree` is depth-first; on large sites, timestamp orders read best narrowed by `$type` or `$within`. Indexed meta fields need a single `$type`. */
export type DocumentSortKey<
  M extends DocumentMetas,
  T extends DocumentTypeKey<M> = DocumentTypeKey<M>,
> =
  | '$tree'
  | '$name'
  | '$createdAt'
  | '$updatedAt'
  | '$publishedAt'
  | (IsSingle<T> extends true ? FieldSortKeys<M[T]> : never)

export interface DocumentFindArgs<
  M extends DocumentMetas,
  T extends DocumentTypeKey<M> = DocumentTypeKey<M>,
  F extends string = string,
  E extends '$ancestors' = never,
  X extends VariantContext = VariantContext,
> {
  where?: DocumentWhere<M, T>
  /** Reads only these top-level meta fields, ones every listed type has; ancestors read the same. */
  fields?: readonly (F & DocumentFieldKey<M, T>)[]
  /** `$ancestors` reads the pages above each page, topmost first, like the page itself. */
  expand?: readonly E[]
  /** Defaults to `$tree`; never-published drafts come last ascending by `$publishedAt`. */
  orderBy?: DocumentSortKey<M, T>
  direction?: 'asc' | 'desc'
  /** Page size, at most 500. Defaults to 50. */
  first?: number
  /** `nextCursor` of the previous page. */
  after?: string | null
  /** Skips this many pages instead of `after`, at most 10,000. */
  offset?: number
  /** Which variant each page shows; pages without one are left out. */
  context?: X
}

export type FoundDocument<
  M extends DocumentMetas,
  T extends DocumentTypeKey<M>,
  F extends string,
  E extends '$ancestors',
> = [E] extends [never]
  ? DocumentItem<M, T, F>
  : DocumentItem<M, T, F> & {
      /** The pages above, topmost first; pages showing no variant are left out. */
      ancestors: DocumentItem<M, DocumentTypeKey<M>, F>[]
    }

export type DocumentFind<
  M extends DocumentMetas,
  X extends VariantContext = VariantContext,
> = <
  const T extends DocumentTypeKey<M> = DocumentTypeKey<M>,
  const F extends string = string,
  const E extends '$ancestors' = never,
>(
  args?: DocumentFindArgs<M, T, F, E, X>,
) => Promise<Page<FoundDocument<M, T, F, E>>>

export interface DocumentCountArgs<
  M extends DocumentMetas,
  X extends VariantContext = VariantContext,
  T extends DocumentTypeKey<M> = DocumentTypeKey<M>,
> {
  where?: DocumentWhere<M, T>
  context?: X
  /** Counting stops above this many matches. Defaults to 10,000. */
  cap?: number
}

/** Pages whose meta fields `R` are shaped like component props under `props`. */
export type DocumentWithProps<
  M extends DocumentMetas,
  I extends { type: string; data: object },
  R extends string,
> = I extends { type: infer K extends DocumentTypeKey<M> }
  ? I & {
      props: MetaPropsOf<
        z.ZodObject<Pick<M[K]['shape'], R & keyof M[K]['shape']>>
      >
    }
  : never

/** Shapes the pages' meta fields, or those in `paths`, like component props under `props`. */
export type DocumentItemsResolve<M extends DocumentMetas> = <
  I extends DocumentItem<M>,
  const P extends keyof I['data'] & string = keyof I['data'] & string,
>(
  items: readonly I[],
  paths?: readonly P[],
) => Promise<DocumentWithProps<M, I, P>[]>
