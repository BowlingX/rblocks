import * as z from 'zod'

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

export function lookupField<C extends PrimitiveLookup>(
  contract: C,
  meta?: LookupFieldOptions & { multiple?: false },
): C['value']
export function lookupField<C extends PrimitiveLookup>(
  contract: C,
  meta: LookupFieldOptions & { multiple: true },
): z.ZodArray<C['value']>
export function lookupField(
  contract: LookupContract,
  meta?: LookupFieldOptions & { multiple?: boolean },
) {
  return buildLookupField(contract, meta)
}
