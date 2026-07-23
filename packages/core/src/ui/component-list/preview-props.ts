import { createElement, type ComponentType, type ReactNode } from 'react'

import { get, set } from 'es-toolkit/compat'
import { z } from 'zod'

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
import { resolveStructuralDefaults } from '#schema'

export interface ComponentListEntry extends Pick<
  ComponentSchemaInput,
  'type' | 'treeIcon' | 'displayLabel'
> {
  component: ComponentType<Record<string, unknown>>
  data: Record<string, unknown>
}

function buildSlotChildren<TRegistry extends SchemaRegistry>(
  slotName: string,
  defaultChildren: readonly {
    type: string
    props?: unknown
    defaultSlots?: unknown
  }[],
  registry: ComponentRegistry<TRegistry>,
): ReactNode {
  if (defaultChildren.length === 0) return null

  const children = defaultChildren
    .map((child) => {
      const entry = registry[child.type]
      if (!entry) return null

      const childProps = buildEntryPreviewProps(
        entry,
        registry,
        (child.props ?? {}) as Record<string, unknown>,
      )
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
): Record<string, unknown> {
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

function buildEntryPreviewProps<TRegistry extends SchemaRegistry>(
  entry: ComponentRegistryEntry,
  registry: ComponentRegistry<TRegistry>,
  propsOverride?: Record<string, unknown>,
): Record<string, unknown> | null {
  const { schema } = entry

  const defaults = resolveDefaults(entry, propsOverride)

  applyExternalFieldStubs(defaults, schema)

  const processed = processPropsForRender(
    defaults,
    schema.props,
    '',
    renderStaticRichText,
  )

  if (schema.slots) {
    const slots: Record<string, ReactNode> = {}
    for (const slotName of Object.keys(schema.slots)) {
      const defaultChildren =
        (
          schema.defaultSlots as
            | Record<
                string,
                readonly {
                  type: string
                  props?: unknown
                  defaultSlots?: unknown
                }[]
              >
            | undefined
        )?.[slotName] ?? []
      slots[slotName] = buildSlotChildren(slotName, defaultChildren, registry)
    }
    processed['slots'] = slots
  }

  return processed
}

export function buildComponentListEntries<TRegistry extends SchemaRegistry>(
  registry: ComponentRegistry<TRegistry>,
): ComponentListEntry[] {
  const entries: ComponentListEntry[] = []

  for (const [type, entry] of Object.entries(registry)) {
    const props = buildEntryPreviewProps(entry, registry)
    if (!props) continue

    entries.push({
      type,
      displayLabel: entry.schema.displayLabel,
      treeIcon: entry.schema.treeIcon,
      component: entry.component as ComponentType<Record<string, unknown>>,
      data: props,
    })
  }

  return entries
}
