import type * as z from 'zod'

import type {
  ReferenceTo,
  referencedCollection,
} from '#fields/reference/types.js'
import type { IndexedValueOf } from '#schema/indexed.js'

export type Join<P extends string, K extends string> = P extends ''
  ? K
  : `${P}.${K}`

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

interface ReferenceEntry<K extends string, T> {
  key: K
  /** The referenced collection, or its name. */
  target: T
}

type IsList<T> =
  NonNullable<z.output<T & z.ZodType>> extends readonly unknown[] ? true : false

type LeafOf<
  T,
  P extends string,
  M extends boolean,
  Mode extends 'index' | 'reference',
> = Mode extends 'index'
  ? [IndexedValueOf<T>] extends [never]
    ? never
    : IndexEntry<P, IndexedValueOf<T>, IsList<T> extends true ? true : M>
  : typeof referencedCollection extends keyof T
    ? T extends ReferenceTo<infer R>
      ? ReferenceEntry<P, R>
      : never
    : never

type EntriesOf<
  T,
  P extends string,
  M extends boolean,
  Mode extends 'index' | 'reference',
  D extends unknown[],
> = [LeafOf<T, P, M, Mode>] extends [never]
  ? [Unwrapped<T>] extends [never]
    ? T extends z.ZodArray<infer E>
      ? EntriesOf<E, P, true, Mode, D>
      : T extends z.ZodObject<infer S>
        ? D['length'] extends 8
          ? never
          : {
              [K in keyof S & string]: EntriesOf<
                S[K],
                Join<P, K>,
                M,
                Mode,
                [...D, 0]
              >
            }[keyof S & string]
        : T extends z.ZodDiscriminatedUnion<infer O> | z.ZodUnion<infer O>
          ? EntriesOf<O[number], P, M, Mode, D>
          : never
    : EntriesOf<Unwrapped<T>, P, M, Mode, D>
  : LeafOf<T, P, M, Mode>

/** The fields of `S` marked `index`, up to 8 field names deep: dot-separated keys, filter value types and whether they hold lists. */
export type IndexEntries<S> =
  EntriesOf<S, '', false, 'index', []> extends infer E extends IndexEntry<
    string,
    unknown,
    boolean
  >
    ? E
    : never

/** The `reference` fields of `S`, up to 8 field names deep: dot-separated keys through objects, lists and union branches, and their targets. */
export type ReferenceEntries<S> =
  EntriesOf<S, '', false, 'reference', []> extends infer E extends
    ReferenceEntry<string, unknown>
    ? E
    : never
