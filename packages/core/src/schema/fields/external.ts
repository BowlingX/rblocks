import { z } from 'zod'

import type { ResolverInput } from '../resolvers.js'
import type { ZodExternalField } from '../type-utils.js'
import type { ExternalFieldMeta } from '../types.js'

import { cms } from '../registry.js'

type ExternalFieldOptions = Omit<ExternalFieldMeta, 'widget' | 'resolver'>

export function externalField<TInput extends z.ZodType, TData>(
  input: ResolverInput<TInput, TData>,
  meta?: ExternalFieldOptions,
): TInput & ZodExternalField<TData> {
  const schema = z.lazy(() => input.inputSchema) as unknown as TInput
  ;(schema as z.ZodType).register(cms, {
    ...meta,
    widget: 'external' as const,
    resolver: input.name,
  })
  return schema as TInput & ZodExternalField<TData>
}
