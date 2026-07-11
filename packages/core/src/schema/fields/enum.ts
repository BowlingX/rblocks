import { z } from 'zod'

import type { EnumBaseOptions, EnumFieldMeta, EnumOption } from '../types.js'

import { registerField } from './register.js'

export function enumField<const T extends EnumOption>(
  options: EnumBaseOptions & { options: readonly T[] },
): z.ZodEnum<{ [K in T['value']]: K }>
export function enumField<const T extends string>(
  options: EnumBaseOptions & { options: readonly T[] },
): z.ZodEnum<{ [K in T]: K }>
export function enumField(
  options: EnumBaseOptions & {
    options: readonly (string | EnumOption)[]
  },
): z.ZodType {
  // FIXME: Review this again
  const { options: rawOptions, ...rest } = options
  const entries = rawOptions.map((o) =>
    typeof o === 'string' ? { value: o, label: o } : o,
  )
  const hasLabels = rawOptions.some((o) => typeof o !== 'string')
  const enumNames = hasLabels ? entries.map((e) => e.label) : undefined

  const meta: EnumFieldMeta = {
    ...rest,
    enumNames,
  }

  return registerField(z.enum(entries.map((e) => e.value)), meta)
}
