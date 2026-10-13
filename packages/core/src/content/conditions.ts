import type * as z from 'zod'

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

/** The fields of `S` marked `index`: dot-separated keys, filter value types and whether they hold lists. */
export type IndexEntries<S> =
  EntriesOf<S, '', false, []> extends infer E extends IndexEntry<
    string,
    unknown,
    boolean
  >
    ? E
    : never

type RangeConditions<V> = [V] extends [boolean]
  ? unknown
  : { gt?: V; gte?: V; lt?: V; lte?: V }

/** A value or conditions that must all hold: `eq`, `in` (up to 500 values) and ranges test the same value, `ne` and `notIn` also match a missing one, `exists` tests for one; list fields add `all`. */
export type FieldCondition<V, M extends boolean = false> =
  | V
  | ({
      eq?: V
      ne?: V
      in?: readonly V[]
      notIn?: readonly V[]
      exists?: boolean
    } & RangeConditions<V> &
      (M extends true ? { all?: readonly V[] } : unknown))

/** Conditions on the indexed fields of `S`; `X` maps keys to further conditions they take, such as `within`. */
export type FieldConditions<S, X = unknown> = {
  readonly [E in IndexEntries<S> as E['key']]?:
    | FieldCondition<E['value'], E['multiple']>
    | (E['multiple'] extends true ? never : null)
    | (E['key'] extends keyof X ? X[E['key']] : never)
}

export type IdCondition =
  | string
  | {
      eq?: string
      ne?: string
      in?: readonly string[]
      notIn?: readonly string[]
    }

export type TimeCondition = FieldCondition<string | Date>

/** Indexed single-valued fields of `S` that are not booleans. */
export type FieldSortKeys<S> = keyof {
  [
    E in IndexEntries<S> as E['multiple'] extends true
      ? never
      : [E['value']] extends [boolean]
        ? never
        : E['key']
  ]: E
}

/** Conditions that must all hold, plus `$or` (2 to 8 alternatives) and `$not`, one level deep and at most 16 conditions in all. */
export type WhereGroups<W> = W & {
  /** Items matching any of these. */
  readonly $or?: readonly W[]
  /** Items these conditions do not match, including items without a value. */
  readonly $not?: W
}
