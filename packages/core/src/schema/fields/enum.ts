import * as z from 'zod'

import type { Indexed, IndexFlag, WithIndex } from '../indexed.js'
import type { EnumBaseOptions, EnumFieldMeta, EnumOption } from '../types.js'

import { registerField } from './register.js'

export function enumField<
  const T extends EnumOption,
  const TIndex extends IndexFlag = undefined,
>(
  options: WithIndex<EnumBaseOptions, TIndex> & { options: readonly T[] },
): Indexed<z.ZodEnum<{ [K in T['value']]: K }>, TIndex, T['value']>
export function enumField<
  const T extends string,
  const TIndex extends IndexFlag = undefined,
>(
  options: WithIndex<EnumBaseOptions, TIndex> & { options: readonly T[] },
): Indexed<z.ZodEnum<{ [K in T]: K }>, TIndex, T>
export function enumField(
  options: EnumBaseOptions & {
    options: readonly (string | EnumOption)[]
  },
) {
  // FIXME: Review this again
  const { options: rawOptions, ...rest } = options
  const declared = rawOptions.map((o): EnumOption =>
    typeof o === 'string' ? { value: o, label: o } : o,
  )
  const schema = z.enum(declared.map((e) => e.value))
  const byValue = new Map(declared.map((entry) => [entry.value, entry]))
  const entries = schema.options.flatMap((value) => byValue.get(value) ?? [])
  const hasLabels = rawOptions.some((o) => typeof o !== 'string')
  const enumNames = hasLabels ? entries.map((e) => e.label) : undefined
  const descriptions = entries.map((entry) => entry.description)

  const meta: EnumFieldMeta = {
    ...rest,
    enumNames,
    ...(descriptions.some(Boolean) && { enumDescriptions: descriptions }),
  }

  return registerField(schema, meta)
}
