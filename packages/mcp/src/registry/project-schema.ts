import type { SchemaRegistry } from '@rblocks/core/cms'
import type { SlotDef } from '@rblocks/core/schema'

import type { FieldConstraints } from './field-constraints.js'

import { projectFieldSchema } from './field-constraints.js'

export interface SlotDescriptor {
  name: string
  label?: string
  allowedTypes: string[]
}

export interface ComponentDescriptor extends FieldConstraints {
  type: string
  displayLabel?: string
  propsSchema: Record<string, unknown>
  slots: SlotDescriptor[]
  externalFields: string[]
  /**
   * Props applied when a create op omits them. Merged one level deep: naming a
   * key replaces its whole value rather than merging into it.
   */
  defaultProps?: Record<string, unknown>
  /** Child component types materialised into each slot on create: real nodes with real content, not placeholders. */
  defaultSlots?: Record<string, string[]>
}

export interface ComponentSummary {
  type: string
  displayLabel?: string
  slots: string[]
}

export function summarizeComponent(
  descriptor: ComponentDescriptor,
): ComponentSummary {
  const summary: ComponentSummary = {
    type: descriptor.type,
    slots: descriptor.slots.map((slot) => slot.name),
  }
  if (descriptor.displayLabel !== undefined) {
    summary.displayLabel = descriptor.displayLabel
  }
  return summary
}

function projectSlot(name: string, slot: SlotDef): SlotDescriptor {
  const descriptor: SlotDescriptor = {
    name,
    allowedTypes: (slot.allowedTypes ?? []).map((allowed) => allowed.type),
  }
  if (slot.label !== undefined) descriptor.label = slot.label
  return descriptor
}

function projectSlots(
  slots: Record<string, SlotDef> | undefined,
): SlotDescriptor[] {
  return Object.entries(slots ?? {}).map(([name, slot]) =>
    projectSlot(name, slot),
  )
}

/**
 * A `defaultValues` provider is project code run at description time; it
 * cannot be allowed to take the whole tool listing down with it.
 */
export function projectDefaults(defaultValues: (() => unknown) | undefined) {
  try {
    return (defaultValues?.() ?? null) as Record<string, unknown> | null
  } catch {
    return null
  }
}

function projectDefaultSlots(
  defaults: SchemaRegistry[string]['defaultSlots'],
): Record<string, string[]> | undefined {
  const entries = Object.entries(defaults ?? {}).flatMap(
    ([slotName, children]) => {
      const types = (children ?? []).map((child) => child.type)
      return types.length > 0 ? [[slotName, types] as const] : []
    },
  )
  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}

export function projectComponentSchema(
  type: string,
  schema: SchemaRegistry[string],
): ComponentDescriptor {
  const { jsonSchema, ...fields } = projectFieldSchema(
    schema.props,
    schema.externalFields,
  )
  const descriptor: ComponentDescriptor = {
    type,
    propsSchema: jsonSchema,
    slots: projectSlots(schema.slots),
    ...fields,
  }
  if (schema.displayLabel !== undefined) {
    descriptor.displayLabel = schema.displayLabel
  }
  const defaultProps = projectDefaults(schema.defaultValues)
  if (defaultProps) descriptor.defaultProps = defaultProps
  const defaultSlots = projectDefaultSlots(schema.defaultSlots)
  if (defaultSlots) descriptor.defaultSlots = defaultSlots
  return descriptor
}

export function projectSchemaRegistry<TRegistry extends SchemaRegistry>(
  registry: TRegistry,
): ComponentDescriptor[] {
  return Object.entries(registry).map(([type, schema]) =>
    projectComponentSchema(type, schema),
  )
}
