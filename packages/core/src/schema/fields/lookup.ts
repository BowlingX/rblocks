import * as z from 'zod'

import type { Indexed, IndexFlag, WithIndex } from '../indexed.js'
import type { LookupContract, LookupPrimitive } from '../lookups.js'
import type { CustomControlMeta, LookupFieldMeta } from '../types.js'

import { registerCmsMeta } from '../registry.js'

export type LookupFieldOptions = Omit<
  LookupFieldMeta,
  'widget' | 'lookup' | 'multiple' | 'yjs'
>

type PrimitiveLookup = LookupContract<z.ZodType<LookupPrimitive>>

/** Registers on a fresh schema, never on the contract's shared value schema. */
export function buildLookupField(
  contract: LookupContract,
  {
    multiple,
    ...meta
  }: LookupFieldOptions & {
    multiple?: boolean
    control?: CustomControlMeta
  } = {},
) {
  const schema = multiple ? z.array(contract.value) : contract.value.clone()
  return registerCmsMeta(schema, {
    ...meta,
    widget: 'lookup',
    lookup: { name: contract.name, mode: contract.mode },
    ...(multiple ? { multiple } : {}),
  })
}

/** A lookup field's value schema, marked as indexed when `index` is set. */
export type LookupFieldSchema<
  C extends LookupContract,
  TIndex extends IndexFlag,
  TMultiple extends boolean | undefined,
> = Indexed<
  TMultiple extends true ? z.ZodArray<C['value']> : C['value'],
  TIndex,
  z.output<C['value']>
>

export function lookupField<
  C extends PrimitiveLookup,
  const TIndex extends IndexFlag = undefined,
>(
  contract: C,
  meta?: WithIndex<LookupFieldOptions, TIndex> & { multiple?: false },
): LookupFieldSchema<C, TIndex, false>
export function lookupField<
  C extends PrimitiveLookup,
  const TIndex extends IndexFlag = undefined,
>(
  contract: C,
  meta: WithIndex<LookupFieldOptions, TIndex> & { multiple: true },
): LookupFieldSchema<C, TIndex, true>
export function lookupField(
  contract: LookupContract,
  meta?: LookupFieldOptions & { multiple?: boolean },
) {
  return buildLookupField(contract, meta)
}
