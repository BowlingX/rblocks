import * as z from 'zod'

import type { BaseFieldMeta } from '#schema/types.js'

import { PAGE_MAX } from '#content/page.js'
import { registerCmsMeta } from '#schema/registry.js'

import { countProblem } from './labels.js'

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

export const sortedKeys = (keys: readonly string[] | undefined) =>
  [...(keys ?? [])].toSorted()

interface ListOrderOptions {
  where?: object
  orderBy?: string
  direction?: 'asc' | 'desc'
  first?: number
  editable?: { direction?: boolean; first?: { max: number } }
}

/** The fixed filter, order and page size of a list field with what editors may change about the order, reporting page sizes beyond 500. */
export function listOrder(options: ListOrderOptions, problems: string[]) {
  const order = {
    where: options.where ? { ...options.where } : null,
    orderBy: options.orderBy ?? null,
    direction: options.direction ?? 'asc',
    first: options.first ?? 10,
  }
  const editable = {
    direction: options.editable?.direction ?? false,
    firstMax: options.editable?.first?.max ?? null,
  }
  countProblem(problems, 'first', order.first, PAGE_MAX)
  countProblem(problems, 'editable.first.max', editable.firstMax ?? 1, PAGE_MAX)
  return { ...order, editable }
}
