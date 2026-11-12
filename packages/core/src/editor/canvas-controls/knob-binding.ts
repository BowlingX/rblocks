import { get } from 'es-toolkit/compat'

import type { PageDocument, SchemaRegistry } from '#cms'

import {
  type ComponentSchemaInput,
  getNumericConstraints,
  getSchemaAtPath,
  type SpacingKnob,
} from '#schema'
import { getFieldTitle } from '#schema/unwrap.js'

import type { SpacingKnobBinding } from './types.js'

import { beginDragUndoSession } from './drag-undo-session.js'

function readNumber(value: unknown) {
  return typeof value === 'number' ? value : undefined
}

export function createKnobBinding(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  schema: ComponentSchemaInput,
  knob: SpacingKnob<Record<string, unknown>>,
  defaults?: Record<string, unknown>,
): SpacingKnobBinding {
  const placement = knob.placement ?? 'inside'
  const fieldSchema = getSchemaAtPath(schema.props, knob.field)
  const constraints = getNumericConstraints(fieldSchema)
  const label =
    knob.label ??
    (fieldSchema && getFieldTitle(fieldSchema)) ??
    knob.field.split('.').at(-1)!
  const fallback = readNumber(get(defaults, knob.field)) ?? 0
  return {
    key: `${knob.field}:${knob.side}:${placement}`,
    side: knob.side,
    placement,
    label,
    min: constraints.min,
    max: constraints.max,
    step: constraints.step,
    formatLabel: (value: number) =>
      knob.format
        ? knob.format(value)
        : `${label}: ${value}${knob.unit ?? 'px'}`,
    read: () => readNumber(doc.getNodeField(nodeId, knob.field)) ?? fallback,
    subscribe: (callback: () => void) => {
      doc.tree.observeNode(nodeId, callback)
      return () => doc.tree.unobserveNode(nodeId, callback)
    },
    write: (value: number) => doc.setNodeField(nodeId, knob.field, value),
    beginDragSession: () => beginDragUndoSession(doc.undoManager),
  }
}

/** The knobs `schema.editor.spacing` lists for the component `nodeId`, reading defaults from the schema. */
export function createKnobBindings(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  schema: ComponentSchemaInput,
): SpacingKnobBinding[] {
  const spacing = schema.editor?.spacing
  if (!spacing) return []
  const defaults = schema.defaultValues?.() as
    | Record<string, unknown>
    | undefined
  return spacing.map((knob) =>
    createKnobBinding(doc, nodeId, schema, knob, defaults),
  )
}
