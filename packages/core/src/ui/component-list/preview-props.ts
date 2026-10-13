import { createElement, type ComponentType, type ReactNode } from 'react'

import { get, set } from 'es-toolkit/compat'
import * as z from 'zod'

import type {
  ComponentRegistry,
  ComponentRegistryEntry,
  SchemaRegistry,
} from '#cms'
import type {
  ComponentSchemaInput,
  ExternalField,
  ExternalFieldDescriptor,
} from '#schema'

import {
  expandWildcardPaths,
  isDescriptorInScope,
  processPropsForRender,
  renderStaticRichText,
  slotFixture,
} from '#cms'
import {
  type DefaultSlotChild,
  resolveStructuralDefaults,
  seededSlots,
} from '#schema'

export interface ComponentListEntry extends Pick<
  ComponentSchemaInput,
  'type' | 'treeIcon' | 'displayLabel' | 'category'
> {
  component: ComponentType<Record<string, unknown>>
  data: Record<string, unknown>
}

function buildSlotChildren<TRegistry extends SchemaRegistry>(
  slotName: string,
  defaultChildren: readonly DefaultSlotChild[],
  registry: ComponentRegistry<TRegistry>,
) {
  if (defaultChildren.length === 0) return null

  const children = defaultChildren
    .map((child) => {
      const entry = registry[child.type]
      if (!entry) return null

      const childProps = buildEntryPreviewProps(entry, registry, {
        props: (child.props ?? {}) as Record<string, unknown>,
        defaultSlots: child.defaultSlots,
      })
      if (!childProps) return null

      return createElement(
        entry.component as ComponentType<Record<string, unknown>>,
        childProps,
      )
    })
    .filter((child) => child !== null)

  return slotFixture(slotName, children)
}

function resolveDefaults(
  entry: ComponentRegistryEntry,
  propsOverride?: Record<string, unknown>,
) {
  const { schema } = entry
  const shape = schema.props.shape as Record<string, z.ZodType>

  const props = {
    ...schema.defaultValues?.(),
    ...propsOverride,
  }

  resolveStructuralDefaults(shape, props)

  const result = schema.props.safeParse(props)
  if (!result.success) {
    throw new Error(
      `Invalid defaults for "${schema.type}". Add defaultValues() or .default() to fix.\n\n${z.prettifyError(result.error)}`,
    )
  }

  return result.data as Record<string, unknown>
}

function applyExternalFieldStubs(
  props: Record<string, unknown>,
  schema: ComponentSchemaInput,
) {
  const schemaWithExternal = schema as ComponentSchemaInput & {
    externalFields?: ExternalFieldDescriptor[]
  }
  const externalFields = schemaWithExternal.externalFields
  if (!externalFields?.length) return

  for (const descriptor of externalFields) {
    if (!isDescriptorInScope(props, descriptor)) continue

    const concretePaths = expandWildcardPaths(props, descriptor.path)
    for (const path of concretePaths) {
      const input = get(props, path) as Record<string, unknown> | undefined
      set(props, path, {
        input: input ?? {},
        status: 'loading',
        data: undefined,
        error: undefined,
      } satisfies ExternalField)
    }
  }
}

/** Preview props of a component, with its slots seeded like an inserted node: from `overrides.defaultSlots` when a parent's default children give them, else from its own `defaultSlots`. */
function buildEntryPreviewProps<TRegistry extends SchemaRegistry>(
  entry: ComponentRegistryEntry,
  registry: ComponentRegistry<TRegistry>,
  overrides: { props?: Record<string, unknown>; defaultSlots?: unknown } = {},
) {
  const { schema } = entry

  const defaults = resolveDefaults(entry, overrides.props)

  applyExternalFieldStubs(defaults, schema)

  const processed = processPropsForRender(
    defaults,
    schema.props,
    '',
    renderStaticRichText,
  )

  if (schema.slots) {
    const seeded = seededSlots(schema, overrides.defaultSlots)
    const slots: Record<string, ReactNode> = {}
    for (const slotName of Object.keys(schema.slots)) {
      slots[slotName] = buildSlotChildren(
        slotName,
        seeded?.[slotName] ?? [],
        registry,
      )
    }
    processed['slots'] = slots
  }

  return processed
}

/** The list entries of `types`, or of every registered type, with preview props whose slotted children may be of any registered type. */
export function buildComponentListEntries<TRegistry extends SchemaRegistry>(
  registry: ComponentRegistry<TRegistry>,
  types?: ReadonlySet<string> | null,
) {
  const entries: ComponentListEntry[] = []

  for (const [type, entry] of Object.entries(registry)) {
    if (types && !types.has(type)) continue
    const props = buildEntryPreviewProps(entry, registry)
    if (!props) continue

    entries.push({
      type,
      displayLabel: entry.schema.displayLabel,
      category: entry.schema.category,
      treeIcon: entry.schema.treeIcon,
      component: entry.component as ComponentType<Record<string, unknown>>,
      data: props,
    })
  }

  return entries
}
