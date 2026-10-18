import type { ReactNode } from 'react'

import type { Simplify } from 'type-fest'

import * as z from 'zod'

import { pathKey } from '#cms/wildcard-paths.js'

import type { ComponentEditorConfig, EditorApiMethods } from './editor/index.js'
import type { FieldPathBranch, FieldPathScope } from './field-paths.js'
import type { SymbolRefAllowed } from './symbol-ref.js'
import type { ExternalFieldSelect, ExternalRefetchMode } from './types.js'

import { validateEditorConfig } from './editor/index.js'
import { collectMetaFields } from './field-paths.js'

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

export type ExternalFieldScope = FieldPathScope

export interface ExternalFieldDescriptor {
  path: string[]
  resolver: string
  inputSchema: z.ZodType
  refetch: ExternalRefetchMode
  scope?: ExternalFieldScope
  /** Every discriminated union option on the way to the field. */
  branches?: readonly FieldPathBranch[]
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
  return (a.branches ?? []).some((left) =>
    (b.branches ?? []).some(
      (right) =>
        branchKey(left) === branchKey(right) &&
        !left.values.some((value) => right.values.includes(value)),
    ),
  )
}

function areExclusiveBranches(group: ExternalFieldDescriptor[]) {
  return group.every((a, i) =>
    group.slice(i + 1).every((b) => excludeEachOther(a, b)),
  )
}

function assertDistinguishable(fields: ExternalFieldDescriptor[]) {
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
            scope: visit.scope,
            branches: visit.branches,
            resolverConfig: meta.resolverConfig,
            select: meta.select,
          }
        : null,
    path,
  )
  assertDistinguishable(fields)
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
