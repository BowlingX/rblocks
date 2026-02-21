import type { ReactNode } from 'react'
import { z } from 'zod'
import { getFieldMeta, unwrapZodSchema } from './schema-utils'
import type { ExternalFieldMeta, ExternalRefetchMode } from './types'

export interface SlotDef {
  label?: string
  optional?: boolean
  allowedTypes?: string[]
}

export interface ComponentSchemaInput<
  TType extends string = string,
  TProps extends z.ZodObject<z.ZodRawShape> = z.ZodObject<z.ZodRawShape>,
  TSlots extends Record<string, SlotDef> = Record<string, SlotDef>,
> {
  type: TType
  props: TProps
  slots?: TSlots
  defaultValues?: () => Partial<z.infer<TProps>>
  /** Icon to display in the document tree */
  treeIcon?: ReactNode
}

export type InferSlots<TSlots extends Record<string, SlotDef>> = {
  [K in keyof TSlots]: TSlots[K]['optional'] extends true
    ? ReactNode | undefined
    : ReactNode
}

export interface ExternalFieldDescriptor {
  path: string[]
  resolver: string
  inputSchema: z.ZodTypeAny
  refetch: ExternalRefetchMode
}

export function collectExternalFields(
  schema: z.ZodTypeAny,
  path: string[] = [],
): ExternalFieldDescriptor[] {
  return [...walkExternalFields(schema, path, new Set())]
}

function* walkExternalFields(
  current: z.ZodTypeAny,
  currentPath: string[],
  visited: Set<z.ZodTypeAny>,
): Generator<ExternalFieldDescriptor> {
  if (visited.has(current)) return
  visited.add(current)

  const meta = getFieldMeta(current)
  if (meta?.widget === 'external') {
    yield {
      path: currentPath,
      resolver: (meta as ExternalFieldMeta).resolver,
      inputSchema: current,
      refetch: (meta as ExternalFieldMeta).refetch ?? 'initial',
    }
    return
  }

  const unwrapped = unwrapZodSchema(current)
  if (visited.has(unwrapped) && unwrapped !== current) return
  visited.add(unwrapped)

  if ('shape' in unwrapped && unwrapped.shape) {
    const shape = unwrapped.shape as Record<string, z.ZodTypeAny>
    for (const [key, fieldSchema] of Object.entries(shape)) {
      yield* walkExternalFields(fieldSchema, [...currentPath, key], visited)
    }
    return
  }

  if (unwrapped instanceof z.ZodDiscriminatedUnion) {
    const def = (
      unwrapped as unknown as {
        _zod: { def: { options: z.ZodObject<z.ZodRawShape>[] } }
      }
    )._zod.def
    const seen = new Set<string>()
    for (const option of def.options) {
      const shape = option.shape as Record<string, z.ZodTypeAny>
      for (const [key, fieldSchema] of Object.entries(shape)) {
        const pathKey = [...currentPath, key].join('.')
        if (!seen.has(pathKey)) {
          seen.add(pathKey)
          yield* walkExternalFields(fieldSchema, [...currentPath, key], visited)
        }
      }
    }
    return
  }

  if ('element' in unwrapped && unwrapped.element) {
    yield* walkExternalFields(
      unwrapped.element as z.ZodTypeAny,
      [...currentPath, '*'],
      visited,
    )
  }
}

export function defineComponent<
  TType extends string,
  TProps extends z.ZodObject<z.ZodRawShape>,
  TSlots extends Record<string, SlotDef> = Record<string, never>,
>(input: ComponentSchemaInput<TType, TProps, TSlots>) {
  const externalFields = collectExternalFields(input.props)
  return { ...input, externalFields }
}
