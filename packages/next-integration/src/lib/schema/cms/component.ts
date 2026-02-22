import type { ReactNode } from 'react'
import { z } from 'zod'
import { getFieldMeta, unwrapZodSchema } from './schema-utils'
import type { ExternalFieldMeta, ExternalRefetchMode } from './types'

export type DefaultSlotChild<
  TSchema extends ComponentSchemaInput = ComponentSchemaInput,
> =
  TSchema extends ComponentSchemaInput<infer TType, infer TProps, infer TSlots>
    ? {
        type: TType
        props?: Partial<z.infer<TProps>>
        defaultSlots?: {
          [K in keyof TSlots]?: DefaultSlotChild<ComponentSchemaInput>[]
        }
      }
    : never

type SlotAllowedChildren<TSlot extends SlotDef> =
  TSlot['allowedTypes'] extends readonly (infer TAllowed extends
    ComponentSchemaInput)[]
    ? DefaultSlotChild<TAllowed>
    : DefaultSlotChild

export interface SlotDef {
  label?: string
  optional?: boolean
  allowedTypes?: ComponentSchemaInput[]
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
  defaultSlots?: {
    [K in keyof TSlots]?: SlotAllowedChildren<TSlots[K]>[]
  }
  /** Icon to display in the document tree */
  treeIcon?: ReactNode
}

export type InferSlots<TSlots extends Record<string, SlotDef>> = {
  [K in keyof TSlots]: TSlots[K]['optional'] extends true
    ? ReactNode | undefined
    : ReactNode
}

export interface ExternalFieldScope {
  discriminatorPath: string[]
  discriminatorValue: string
}

export interface ExternalFieldDescriptor {
  path: string[]
  resolver: string
  inputSchema: z.ZodTypeAny
  refetch: ExternalRefetchMode
  scope?: ExternalFieldScope
}

export function collectExternalFields(
  schema: z.ZodTypeAny,
  path: string[] = [],
): ExternalFieldDescriptor[] {
  return [...walkExternalFields(schema, path, new Set())]
}

function getDiscriminatorValue(
  shape: Record<string, z.ZodTypeAny>,
  discriminatorKey: string,
): string | undefined {
  const schema = shape[discriminatorKey]
  if (!schema) return undefined
  const unwrapped = unwrapZodSchema(schema)
  if ('value' in unwrapped && typeof unwrapped.value === 'string') {
    return unwrapped.value
  }
  return undefined
}

function* walkExternalFields(
  current: z.ZodTypeAny,
  currentPath: string[],
  visited: Set<z.ZodTypeAny>,
  scope?: ExternalFieldScope,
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
      scope,
    }
    return
  }

  const unwrapped = unwrapZodSchema(current)
  if (visited.has(unwrapped) && unwrapped !== current) return
  visited.add(unwrapped)

  if ('shape' in unwrapped && unwrapped.shape) {
    const shape = unwrapped.shape as Record<string, z.ZodTypeAny>
    for (const [key, fieldSchema] of Object.entries(shape)) {
      yield* walkExternalFields(
        fieldSchema,
        [...currentPath, key],
        visited,
        scope,
      )
    }
    return
  }

  if (unwrapped instanceof z.ZodDiscriminatedUnion) {
    const def = (
      unwrapped as unknown as {
        _zod: {
          def: {
            options: z.ZodObject<z.ZodRawShape>[]
            discriminator: string
          }
        }
      }
    )._zod.def
    const discriminatorKey = def.discriminator
    for (const option of def.options) {
      const shape = option.shape as Record<string, z.ZodTypeAny>
      const discriminatorValue = getDiscriminatorValue(shape, discriminatorKey)
      const optionScope: ExternalFieldScope | undefined = discriminatorValue
        ? {
            discriminatorPath: [...currentPath, discriminatorKey],
            discriminatorValue,
          }
        : undefined
      for (const [key, fieldSchema] of Object.entries(shape)) {
        if (key === discriminatorKey) continue
        const fieldScope = optionScope ?? scope
        yield* walkExternalFields(
          fieldSchema,
          [...currentPath, key],
          new Set(visited),
          fieldScope,
        )
      }
    }
    return
  }

  if ('element' in unwrapped && unwrapped.element) {
    yield* walkExternalFields(
      unwrapped.element as z.ZodTypeAny,
      [...currentPath, '*'],
      visited,
      scope,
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
