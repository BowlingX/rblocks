import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { SpacingKnobBinding } from '@rblocks/core/internal/editor/canvas-controls/types.js'

import { createKnobBindings } from '@rblocks/core/internal/editor/canvas-controls/knob-binding.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'

import type { SpacingKnob } from '#protocol'

import { componentSchemaOf } from './component-schema.js'

type Doc = PageDocument<SchemaRegistry>

const NO_KNOBS: readonly SpacingKnobBinding[] = []
const bindings = new WeakMap<Doc, Map<string, readonly SpacingKnobBinding[]>>()

/** The spacing knobs of the component `nodeId`, as its schema lists them; built once per node while it exists. */
export function knobBindingsOf(doc: Doc, nodeId: string) {
  const schema = componentSchemaOf(doc, nodeId)
  if (!schema) return NO_KNOBS
  const byNode = getOrCreate(
    bindings,
    doc,
    () => new Map<string, readonly SpacingKnobBinding[]>(),
  )
  return getOrCreate(byNode, nodeId, () =>
    createKnobBindings(doc, nodeId, schema),
  )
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
