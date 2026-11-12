import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { SpacingKnobBinding } from '@rblocks/core/internal/editor/canvas-controls/types.js'

import { createKnobBinding } from '@rblocks/core/internal/editor/canvas-controls/knob-binding.js'

import type { SpacingKnob } from '#protocol'

import { componentSchemaOf } from './component-schema.js'

type Doc = PageDocument<SchemaRegistry>

const NO_KNOBS: readonly SpacingKnobBinding[] = []
const bindings = new WeakMap<Doc, Map<string, readonly SpacingKnobBinding[]>>()

function createBindings(doc: Doc, nodeId: string) {
  const schema = componentSchemaOf(doc, nodeId)
  const spacing = schema?.editor?.spacing
  if (!schema || !spacing) return NO_KNOBS
  const defaults = schema.defaultValues?.() as
    | Record<string, unknown>
    | undefined
  return spacing.map((knob) =>
    createKnobBinding(doc, nodeId, schema, knob, defaults),
  )
}

/** The spacing knobs of the component `nodeId`, as its schema lists them; built once per node. */
export function knobBindingsOf(doc: Doc, nodeId: string) {
  let byNode = bindings.get(doc)
  if (!byNode) {
    byNode = new Map()
    bindings.set(doc, byNode)
  }
  let knobs = byNode.get(nodeId)
  if (!knobs) {
    knobs = createBindings(doc, nodeId)
    byNode.set(nodeId, knobs)
  }
  return knobs
}

export function knobBindingOf(doc: Doc, nodeId: string, key: string) {
  return knobBindingsOf(doc, nodeId).find((knob) => knob.key === key)
}

export function spacingKnobOf(knob: SpacingKnobBinding): SpacingKnob {
  const value = knob.read()
  return {
    key: knob.key,
    side: knob.side,
    placement: knob.placement,
    label: knob.label,
    min: knob.min ?? 0,
    max: knob.max ?? null,
    step: knob.step ?? null,
    value,
    text: knob.formatLabel(value),
  }
}

/** `value` rounded to the knob's step and kept within its range, as the web's knob drags write it. */
export function knobValue(knob: SpacingKnobBinding, value: number) {
  const stepped = knob.step
    ? Math.round(value / knob.step) * knob.step
    : Math.round(value)
  return Math.min(Math.max(stepped, knob.min ?? 0), knob.max ?? Infinity)
}
