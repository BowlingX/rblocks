import type { IndexableFieldMeta } from './types.js'

export declare const indexedValue: unique symbol

export type IndexFlag = IndexableFieldMeta['index']

export type WithIndex<M, TIndex extends IndexFlag> = Omit<M, 'index'> & {
  index?: TIndex
}

/** Type-level marker of an indexed field's filter value type. */
export interface IndexedField<TValue> {
  readonly [indexedValue]?: TValue
}

export type Indexed<T, TIndex extends IndexFlag, TValue> = [TIndex] extends [
  never,
]
  ? T
  : [TIndex] extends [true | 'unique']
    ? T & IndexedField<TValue>
    : T

export type IndexedValueOf<T> = typeof indexedValue extends keyof T
  ? T extends IndexedField<infer V>
    ? V
    : never
  : never
