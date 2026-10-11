import type { IndexableFieldMeta } from './types.js'

export declare const indexedValue: unique symbol

/** The `index` option of a field: off, on, or on with each value on one item only. */
export type IndexFlag = IndexableFieldMeta['index']

/** Field options with `index` captured as `TIndex`. */
export type WithIndex<M, TIndex extends IndexFlag> = Omit<M, 'index'> & {
  index?: TIndex
}

/** Type-level marker of a field built with `index`: the value type its filters compare. */
export interface IndexedField<TValue> {
  readonly [indexedValue]?: TValue
}

/** `T`, marked as indexed when its `index` option is set. */
export type Indexed<T, TIndex extends IndexFlag, TValue> = [TIndex] extends [
  never,
]
  ? T
  : [TIndex] extends [true | 'unique']
    ? T & IndexedField<TValue>
    : T

/** The value type an indexed field schema filters by; `never` for fields without `index`. */
export type IndexedValueOf<T> = typeof indexedValue extends keyof T
  ? T extends IndexedField<infer V>
    ? V
    : never
  : never
