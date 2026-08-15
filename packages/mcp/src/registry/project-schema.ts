import { z } from 'zod'

import type {
  McpComponentSchema,
  McpDefaultSlotChild,
  McpSchemaRegistry,
  McpSlotDef,
} from './types.js'

import {
  collectReferenceFields,
  type ReferenceFieldConstraint,
} from './reference-fields.js'
import {
  collectRichTextConstraints,
  type RichTextConstraint,
} from './richtext-constraints.js'
import { STUBBABLE_SCHEMA_IDS, stubSchemaDefs } from './stub-defs.js'

export interface SlotDescriptor {
  name: string
  label?: string
  allowedTypes: string[]
}

export interface ComponentDescriptor {
  type: string
  displayLabel?: string
  propsSchema: Record<string, unknown>
  slots: SlotDescriptor[]
  externalFields: string[]
  richText: RichTextConstraint[]
  /** Asset and link props, each written as an id rather than as the whole object `propsSchema` shows. */
  references: ReferenceFieldConstraint[]
  /**
   * Props applied when a create op omits them, doubling as a worked example
   * of every richtext field's shape. Merged one level deep — naming a key
   * replaces its whole value rather than merging into it.
   */
  defaultProps?: Record<string, unknown>
  /** Child component types materialised into each slot on create — real nodes with real content, not placeholders. */
  defaultSlots?: Record<string, string[]>
}

/** The cheap projection `list_components` returns, without any prop schema. */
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

function projectSlot(name: string, slot: McpSlotDef): SlotDescriptor {
  const descriptor: SlotDescriptor = {
    name,
    allowedTypes: (slot.allowedTypes ?? []).map((allowed) => allowed.type),
  }
  if (slot.label !== undefined) descriptor.label = slot.label
  return descriptor
}

function projectSlots(
  slots: Readonly<Record<string, McpSlotDef>> | undefined,
): SlotDescriptor[] {
  return Object.entries(slots ?? {}).map(([name, slot]) =>
    projectSlot(name, slot),
  )
}

/**
 * A `defaultValues` provider is project code run at description time — it
 * cannot be allowed to take the whole tool listing down with it.
 */
function projectDefaultProps(
  schema: McpComponentSchema,
): Record<string, unknown> | undefined {
  if (!schema.defaultValues) return undefined
  try {
    const values = schema.defaultValues()
    if (typeof values !== 'object' || values === null) return undefined
    return values as Record<string, unknown>
  } catch {
    return undefined
  }
}

function projectDefaultSlots(
  defaults: McpComponentSchema['defaultSlots'],
): Record<string, string[]> | undefined {
  const entries = Object.entries(defaults ?? {}).flatMap(
    ([slotName, children]) => {
      const types = (children ?? []).map(
        (child: McpDefaultSlotChild) => child.type,
      )
      return types.length > 0 ? [[slotName, types] as const] : []
    },
  )
  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}

export function projectComponentSchema(
  type: string,
  schema: McpComponentSchema,
): ComponentDescriptor {
  const descriptor: ComponentDescriptor = {
    type,
    propsSchema: stubSchemaDefs(
      z.toJSONSchema(schema.props, { io: 'input' }),
      STUBBABLE_SCHEMA_IDS,
    ),
    slots: projectSlots(schema.slots),
    externalFields: schema.externalFields.map((field) => field.path.join('.')),
    richText: collectRichTextConstraints(schema.props),
    references: collectReferenceFields(schema.props),
  }
  if (schema.displayLabel !== undefined) {
    descriptor.displayLabel = schema.displayLabel
  }
  const defaultProps = projectDefaultProps(schema)
  if (defaultProps) descriptor.defaultProps = defaultProps
  const defaultSlots = projectDefaultSlots(schema.defaultSlots)
  if (defaultSlots) descriptor.defaultSlots = defaultSlots
  return descriptor
}

export function projectSchemaRegistry(
  registry: McpSchemaRegistry,
): ComponentDescriptor[] {
  return Object.entries(registry).map(([type, schema]) =>
    projectComponentSchema(type, schema),
  )
}
