import type { ReactNode } from 'react'

import type { Simplify } from 'type-fest'

import { z } from 'zod'

import type { ComponentEditorConfig, EditorApiMethods } from './editor/index.js'
import type {
  ExternalFieldMeta,
  ExternalFieldSelect,
  ExternalRefetchMode,
} from './types.js'

import { validateEditorConfig } from './editor/index.js'
import { getFieldMeta, unwrapZodSchema } from './schema-utils.js'

export type DefaultSlotChild<
  TSchema extends ComponentSchemaInput = ComponentSchemaInput,
> =
  TSchema extends ComponentSchemaInput<infer TType, infer TProps, infer TSlots>
    ? {
        type: TType
        props?: Partial<z.input<TProps>>
        defaultSlots?: {
          [K in keyof TSlots]?: SlotAllowedChildren<TSlots[K]>[]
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
  allowedTypes?: ComponentSchemaInput[]
}

export interface ComponentSchemaInput<
  TType extends string = string,
  TProps extends z.ZodObject<z.ZodRawShape> = z.ZodObject<z.ZodRawShape>,
  TSlots extends Record<string, SlotDef> = Record<string, SlotDef>,
  TApi extends EditorApiMethods = EditorApiMethods,
> {
  /** The type name of the component, used for identification and should be unique across your schema */
  type: TType
  /** Props of the component, this is the schema that will be used to generate the UI and provide Props to the component */
  props: TProps
  /** Optional slots that a component defines, these are places where child components can be placed */
  slots?: TSlots
  /** Default values provider, you can also use `default()` on each prop, but fields defined here will take precedence. */
  defaultValues?: () => z.input<TProps>
  /** Optional default slot content you can define when a component is added */
  defaultSlots?: {
    [K in keyof TSlots]?: SlotAllowedChildren<TSlots[K]>[]
  }
  /** Icon to display in the document tree */
  treeIcon?: ReactNode
  /** optional descriptive label */
  displayLabel?: string
  /** Editor-canvas-only controls and overrides; never affects the static render. */
  editor?: ComponentEditorConfig<NoInfer<TProps>, TApi>
}

declare const SLOT_BRAND: unique symbol

/**
 * The rendered content of a declared slot. Renderable anywhere a ReactNode is
 * accepted; additionally carries the slot name at the type level so it can be
 * passed to `useSlotChildCount`. Construct test/story values via `slotFixture`.
 */
export type SlotContent<K extends string = string> = ReactNode & {
  readonly [SLOT_BRAND]: K
}

export type SlotsRecord = Record<string, SlotContent | null | undefined>

export type InferSlots<TSlots extends Record<string, SlotDef>> = Simplify<{
  [K in keyof TSlots]: SlotContent<K & string>
}>

export type ExternalFieldScope =
  | { discriminatorPath: string[]; discriminatorValue: string }
  | { unionPath: string[] }

export interface ExternalFieldDescriptor {
  path: string[]
  resolver: string
  inputSchema: z.ZodType
  refetch: ExternalRefetchMode
  scope?: ExternalFieldScope
  resolverConfig?: unknown
  select?: ExternalFieldSelect
}

export function collectExternalFields(
  schema: z.ZodType,
  path: string[] = [],
): ExternalFieldDescriptor[] {
  return [...walkExternalFields(schema, path, new Set())]
}

function getDiscriminatorValue(
  shape: Record<string, z.ZodType>,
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
  current: z.ZodType,
  currentPath: string[],
  visited: Set<z.ZodType>,
  scope?: ExternalFieldScope,
): Generator<ExternalFieldDescriptor> {
  if (visited.has(current)) return
  visited.add(current)

  const meta = getFieldMeta(current)
  if (meta?.widget === 'external') {
    const externalMeta = meta as ExternalFieldMeta
    yield {
      path: currentPath,
      resolver: externalMeta.resolver,
      inputSchema: current,
      refetch: externalMeta.refetch ?? 'initial',
      scope,
      resolverConfig: externalMeta.resolverConfig,
      select: externalMeta.select,
    }
    return
  }

  const unwrapped = unwrapZodSchema(current)
  if (visited.has(unwrapped) && unwrapped !== current) return
  visited.add(unwrapped)

  if ('shape' in unwrapped && unwrapped.shape) {
    const shape = unwrapped.shape as Record<string, z.ZodType>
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
      const shape = option.shape as Record<string, z.ZodType>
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

  if (unwrapped instanceof z.ZodUnion) {
    const def = (
      unwrapped as unknown as { _zod: { def: { options: z.ZodType[] } } }
    )._zod.def
    for (const option of def.options) {
      const unwrappedOption = unwrapZodSchema(option)
      const optionScope =
        'shape' in unwrappedOption && unwrappedOption.shape
          ? ({ unionPath: currentPath } satisfies ExternalFieldScope)
          : scope
      yield* walkExternalFields(
        option,
        currentPath,
        new Set(visited),
        optionScope,
      )
    }
    return
  }

  if ('element' in unwrapped && unwrapped.element) {
    yield* walkExternalFields(
      unwrapped.element as z.ZodType,
      [...currentPath, '*'],
      visited,
      scope,
    )
  }
}

type ValidSlotNames<TSlots> = {
  [K in keyof TSlots]: K extends `$${string}` ? never : TSlots[K]
}

export function defineComponent<
  TType extends string,
  TProps extends z.ZodObject<z.ZodRawShape>,
  TSlots extends Record<string, SlotDef> = Record<string, never>,
  TApi extends EditorApiMethods = Record<string, never>,
>(
  input: ComponentSchemaInput<TType, TProps, TSlots, TApi> & {
    slots?: ValidSlotNames<TSlots>
  },
) {
  for (const slotName of Object.keys(input.slots ?? {})) {
    if (slotName.startsWith('$')) {
      throw new Error(
        `Slot name "${slotName}" in component "${input.type}" is reserved: slot names must not start with "$".`,
      )
    }
  }
  validateEditorConfig(input.type, input.props, input.editor)
  const externalFields = collectExternalFields(input.props)
  return { ...input, externalFields }
}
