import type { ComponentType, ReactNode } from 'react'
import { createElement, Fragment } from 'react'
import { getFieldMeta } from '#schema'
import { processPropsForRender, renderStaticRichText } from '#cms'
import type { ComponentRegistry, ComponentRegistryEntry } from '#cms'
import type { SchemaRegistry } from '#cms'

export interface ComponentListEntry {
  type: string
  label: string
  icon?: ReactNode
  component: ComponentType<Record<string, unknown>>
  data: Record<string, unknown>
}

function buildSlotChildren<TRegistry extends SchemaRegistry>(
  defaultChildren: readonly {
    type: string
    props?: unknown
    defaultSlots?: unknown
  }[],
  registry: ComponentRegistry<TRegistry>,
): ReactNode {
  if (defaultChildren.length === 0) return null

  return createElement(
    Fragment,
    null,
    ...defaultChildren.map((child, i) => {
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
        { key: i, ...childProps },
      )
    }),
  )
}

function resolveDefaults(
  entry: ComponentRegistryEntry,
  propsOverride?: Record<string, unknown>,
): Record<string, unknown> {
  const { schema } = entry

  const explicitDefaults = schema.defaultValues?.() ?? {}
  const merged = { ...explicitDefaults, ...propsOverride }

  const shape = schema.props.shape as Record<string, import('zod').ZodTypeAny>

  for (const [key, fieldSchema] of Object.entries(shape)) {
    if (key in merged) continue

    const meta = getFieldMeta(fieldSchema)
    if (meta?.widget === 'external') {
      merged[key] = {
        input: {},
        status: 'loading',
        data: undefined,
        error: undefined,
      }
    }
  }

  const result = schema.props.safeParse(merged)
  if (result.success) {
    return result.data as Record<string, unknown>
  }

  return merged
}

function buildEntryPreviewProps<TRegistry extends SchemaRegistry>(
  entry: ComponentRegistryEntry,
  registry: ComponentRegistry<TRegistry>,
  propsOverride?: Record<string, unknown>,
): Record<string, unknown> | null {
  const { schema } = entry

  const defaults = resolveDefaults(entry, propsOverride)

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
      slots[slotName] = buildSlotChildren(defaultChildren, registry)
    }
    processed.slots = slots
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
      label: entry.schema.displayLabel || type,
      icon: entry.schema.treeIcon,
      component: entry.component as ComponentType<Record<string, unknown>>,
      data: props,
    })
  }

  return entries
}
