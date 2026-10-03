import * as z from 'zod'

import type {
  ColorBaseOptions,
  ColorFieldMeta,
  ColorLikeValue,
  ColorPreset,
} from '../types.js'

import { registerField } from './register.js'

export function colorField<const T extends ColorPreset>(
  options: ColorBaseOptions & {
    presets: readonly T[]
    presetsOnly: false
  },
): z.ZodType<ColorLikeValue, ColorLikeValue>
export function colorField<const T extends ColorPreset>(
  options: ColorBaseOptions & {
    presets: readonly T[]
    presetsOnly?: true
  },
): z.ZodEnum<{ [K in T['value']]: K }>
export function colorField(
  options?: ColorBaseOptions,
): z.ZodType<ColorLikeValue, ColorLikeValue>
export function colorField(
  options?: ColorBaseOptions & {
    presets?: readonly ColorPreset[]
    presetsOnly?: boolean
  },
): z.ZodType {
  const presets: readonly ColorPreset[] = options?.presets ?? []
  const presetsOnly = presets.length > 0 && options?.presetsOnly !== false

  const colorMeta: ColorFieldMeta = {
    ...options,
    widget: 'color',
    presets,
    presetsOnly,
  }

  if (!presetsOnly) {
    return registerField(z.string(), colorMeta)
  }

  const [first, ...rest] = presets.map((p) => p.value)
  return registerField(z.enum([first!, ...rest]), colorMeta)
}
