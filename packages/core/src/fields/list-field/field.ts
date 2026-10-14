import * as z from 'zod'

import type { BaseFieldMeta } from '#schema/types.js'

import { registerCmsMeta } from '#schema/registry.js'

export type ListFieldMeta = Pick<
  BaseFieldMeta,
  'label' | 'description' | 'labelPosition'
>

/** The external field `resolver` resolves with `config`, storing `stored`; throws every problem found under `name`. */
export function listField(
  name: string,
  resolver: string,
  stored: z.ZodType,
  config: object,
  { label, description, labelPosition }: ListFieldMeta,
  problems: readonly string[],
) {
  if (problems.length > 0) {
    throw new Error(
      `${name}:\n${problems.map((problem) => `- ${problem}`).join('\n')}`,
    )
  }
  return registerCmsMeta(
    z.lazy(() => stored),
    {
      label,
      description,
      labelPosition,
      widget: 'external',
      resolver,
      refetch: 'always',
      resolverConfig: config,
    },
  )
}
