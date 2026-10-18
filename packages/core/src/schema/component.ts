import type { ReactNode } from 'react'

import type { Simplify } from 'type-fest'

import * as z from 'zod'

import { pathKey } from '#cms/wildcard-paths.js'

import type { ComponentEditorConfig, EditorApiMethods } from './editor/index.js'
import type { FieldPathBranch, UnionScope } from './field-paths.js'
import type { SymbolRefAllowed } from './symbol-ref.js'
import type { ExternalFieldSelect, ExternalRefetchMode } from './types.js'

import { validateEditorConfig } from './editor/index.js'
import { collectMetaFields, unionScopeOf } from './field-paths.js'
import { getSchemaAtPath, optionsOf, unwrapZodSchema } from './schema-utils.js'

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
  TSlot['allowedTypes'] extends readonly (infer TAllowed)[]
    ? TAllowed extends ComponentSchemaInput
      ? DefaultSlotChild<TAllowed>
      : never
    : DefaultSlotChild

export type AllowedChildType = ComponentSchemaInput | SymbolRefAllowed

export interface SlotDef {
  label?: string
  allowedTypes?: AllowedChildType[]
}

export interface ComponentSchemaInput<
  TType extends string = string,
  TProps extends z.ZodObject<z.ZodRawShape> = z.ZodObject<z.ZodRawShape>,
  TSlots extends Record<string, SlotDef> = Record<string, SlotDef>,
  TApi extends EditorApiMethods = EditorApiMethods,
> {
  /** Unique type name identifying the component across your schema. */
  type: TType
  /** Prop schema; generates the editor UI and the component's runtime props. */
  props: TProps
  /** Slots where child components can be placed. */
  slots?: TSlots
  /** Default values provider; takes precedence over per-prop `default()`. */
  defaultValues?: () => z.input<TProps>
  /** Default slot content seeded when the component is added. */
  defaultSlots?: {
    [K in keyof TSlots]?: SlotAllowedChildren<TSlots[K]>[]
  }
  /** Icon to display in the document tree */
  treeIcon?: ReactNode
  /** optional descriptive label */
  displayLabel?: string
  /** Groups the component in the add-component list; localize it like `displayLabel`. */
  category?: string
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

export interface ExternalFieldDescriptor extends UnionScope {
  path: string[]
  resolver: string
  inputSchema: z.ZodType
  refetch: ExternalRefetchMode
  resolverConfig?: unknown
  select?: ExternalFieldSelect
}

export type SeededSlots = Record<string, readonly DefaultSlotChild[]>

/** A node's starting slot children: `given` by its parent's defaults, else its own `defaultSlots`. */
export const seededSlots = (
  schema: Pick<ComponentSchemaInput, 'defaultSlots'>,
  given?: unknown,
) => (given ?? schema.defaultSlots) as SeededSlots | undefined

const branchKey = (branch: FieldPathBranch) =>
  pathKey([...branch.path, branch.key])

function excludeEachOther(
  a: ExternalFieldDescriptor,
  b: ExternalFieldDescriptor,
) {
  return (a.branches ?? []).some(({ values: left, ...branch }) =>
    (b.branches ?? []).some(
      ({ values: right, ...other }) =>
        !!left &&
        !!right &&
        branchKey(branch) === branchKey(other) &&
        new Set(left).isDisjointFrom(new Set(right)),
    ),
  )
}

function areExclusiveBranches(group: ExternalFieldDescriptor[]) {
  return group.every((a, i) =>
    group.slice(i + 1).every((b) => excludeEachOther(a, b)),
  )
}

function sharedMember(
  schema: z.ZodType,
  prefix: readonly string[],
  { path, key, values }: FieldPathBranch,
) {
  if (values) return false
  const at = path
    .slice(prefix.length)
    .map((segment) => (segment === '*' ? '0' : segment))
  const union = unwrapZodSchema(getSchemaAtPath(schema, at) ?? z.never())
  if (!(union instanceof z.ZodUnion)) return false
  const owners = optionsOf(union).filter((option) => {
    const { shape } = unwrapZodSchema(option) as { shape?: object }
    return !!shape && Object.hasOwn(shape, key)
  })
  return owners.length > 1
}

function assertDistinguishable(
  fields: ExternalFieldDescriptor[],
  schema: z.ZodType,
  prefix: readonly string[],
) {
  for (const field of fields) {
    const shared = field.branches?.find((branch) =>
      sharedMember(schema, prefix, branch),
    )
    if (shared) {
      throw new Error(
        `External field "${pathKey(field.path)}" sits in a union option whose "${shared.key}" another option of "${pathKey(shared.path)}" also declares: use a discriminated union whose options have distinct literals.`,
      )
    }
  }
  const byPath = Map.groupBy(fields, (field) => pathKey(field.path))
  for (const [key, group] of byPath) {
    if (group.length > 1 && !areExclusiveBranches(group)) {
      throw new Error(
        `External field "${key}" is declared in several union options that its value cannot tell apart: use a discriminated union whose options have distinct literals.`,
      )
    }
  }
}

export function collectExternalFields(schema: z.ZodType, path: string[] = []) {
  const fields = collectMetaFields<ExternalFieldDescriptor>(
    schema,
    (meta, visit) =>
      meta.widget === 'external'
        ? {
            path: visit.path,
            resolver: meta.resolver,
            inputSchema: visit.schema,
            refetch: meta.refetch ?? 'initial',
            ...unionScopeOf(visit),
            resolverConfig: meta.resolverConfig,
            select: meta.select,
          }
        : null,
    path,
  )
  assertDistinguishable(fields, schema, path)
  return fields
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
  if (input.type.startsWith('$')) {
    throw new Error(
      `Component type "${input.type}" is reserved: component types must not start with "$".`,
    )
  }
  for (const slotName of Object.keys(input.slots ?? {})) {
    if (!slotName || slotName.startsWith('$') || slotName.includes(':')) {
      throw new Error(
        `Slot name "${slotName}" in component "${input.type}" is reserved: slot names must be non-empty, must not start with "$" and must not contain ":".`,
      )
    }
  }
  validateEditorConfig(input.type, input.props, input.editor)
  const externalFields = collectExternalFields(input.props)
  return { ...input, externalFields }
}
