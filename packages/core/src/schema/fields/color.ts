import * as z from 'zod'

import type { Indexed, IndexFlag, WithIndex } from '../indexed.js'
import type {
  ColorBaseOptions,
  ColorFieldMeta,
  ColorLikeValue,
  ColorPreset,
} from '../types.js'

import { registerField } from './register.js'

export function colorField<
  const T extends ColorPreset,
  const TIndex extends IndexFlag = undefined,
>(
  options: WithIndex<ColorBaseOptions, TIndex> & {
    presets: readonly T[]
    presetsOnly: false
  },
): Indexed<z.ZodType<ColorLikeValue, ColorLikeValue>, TIndex, ColorLikeValue>
export function colorField<
  const T extends ColorPreset,
  const TIndex extends IndexFlag = undefined,
>(
  options: WithIndex<ColorBaseOptions, TIndex> & {
    presets: readonly T[]
    presetsOnly?: true
  },
): Indexed<z.ZodEnum<{ [K in T['value']]: K }>, TIndex, T['value']>
export function colorField<const TIndex extends IndexFlag = undefined>(
  options?: WithIndex<ColorBaseOptions, TIndex>,
): Indexed<z.ZodType<ColorLikeValue, ColorLikeValue>, TIndex, ColorLikeValue>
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
