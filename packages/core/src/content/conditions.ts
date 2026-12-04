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

/** A value or conditions that must all hold; `in` takes up to 500 values, `ne` and `notIn` also match a missing value. */
export type FieldCondition<V, M extends boolean = false> =
  | V
  | (ValueConditions<V> & { exists?: boolean } & (M extends true
        ? { all?: readonly V[] }
        : unknown))

export type FieldConditions<S, X = unknown> = {
  readonly [E in IndexEntries<S> as E['key']]?:
    | FieldCondition<E['value'], E['multiple']>
    | (E['multiple'] extends true ? never : null)
    | (E['key'] extends keyof X ? X[E['key']] : never)
}

/** A value that is always there, or the values it is or is not one of. */
export type ChoiceCondition<V extends string> =
  | V
  | {
      eq?: V
      ne?: V
      in?: readonly V[]
      notIn?: readonly V[]
    }

export type IdCondition = ChoiceCondition<string>

export type Subtrees = string | readonly string[]

export type TimeCondition = string | Date | ValueConditions<string | Date>

export type FieldSortKeys<S> = keyof {
  [
    E in IndexEntries<S> as E['multiple'] extends true
      ? never
      : [E['value']] extends [boolean]
        ? never
        : E['key']
  ]: E
}

/** `$or` takes 2 to 8 alternatives; at most 8 conditions per object and 16 in all. */
export type WhereGroups<W> = W & {
  /** Items matching any of these. */
  readonly $or?: readonly NoInfer<W>[]
  /** Items these conditions do not match, including items without a value. */
  readonly $not?: NoInfer<W>
}

/** Whether `T` is exactly one type, not a union or never. */
export type IsSingle<T, U = T> = [T] extends [never]
  ? false
  : T extends unknown
    ? [U] extends [T]
      ? true
      : false
    : never
