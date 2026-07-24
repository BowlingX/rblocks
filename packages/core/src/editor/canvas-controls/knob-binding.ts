import { get } from 'es-toolkit/compat'

import type { PageDocument, SchemaRegistry } from '#cms'

import {
  type ComponentSchemaInput,
  getNumericConstraints,
  getSchemaAtPath,
  type SpacingKnob,
} from '#schema'

import type { SpacingKnobBinding } from './types.js'

import { beginDragUndoSession } from './drag-undo-session.js'

function readNumber(value: unknown) {
  return typeof value === 'number' ? value : undefined
}

function fieldTitle(fieldSchema: ReturnType<typeof getSchemaAtPath>) {
  const title = fieldSchema?.meta()?.['title']
  return typeof title === 'string' ? title : undefined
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
    knob.label ?? fieldTitle(fieldSchema) ?? knob.field.split('.').at(-1)!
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
