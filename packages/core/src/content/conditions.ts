import type { IndexEntries } from './field-entries.js'

type RangeConditions<V> = [V] extends [boolean]
  ? unknown
  : { gt?: V; gte?: V; lt?: V; lte?: V }

type ValueConditions<V> = {
  eq?: V
  ne?: V
  in?: readonly V[]
  notIn?: readonly V[]
} & RangeConditions<V>

/** A value or conditions that must all hold: `eq`, `in` (up to 500 values) and ranges test the same value, `ne` and `notIn` also match a missing one, `exists` tests for one; list fields add `all`. */
export type FieldCondition<V, M extends boolean = false> =
  | V
  | (ValueConditions<V> & { exists?: boolean } & (M extends true
        ? { all?: readonly V[] }
        : unknown))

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

/** An item, or up to 50, as a subtree condition takes them. */
export type Subtrees = string | readonly string[]

/** A timestamp every item has. */
export type TimeCondition = string | Date | ValueConditions<string | Date>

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

/** Conditions that must all hold, plus `$or` (2 to 8 alternatives) and `$not`, one level deep, with at most 8 conditions per object and 16 in all. */
export type WhereGroups<W> = W & {
  /** Items matching any of these. */
  readonly $or?: readonly W[]
  /** Items these conditions do not match, including items without a value. */
  readonly $not?: W
}
