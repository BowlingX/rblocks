import { describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import type { SpacingKnob } from '#schema'

import { createPageDocument, type SchemaRegistry } from '#cms'
import { defineComponent, field } from '#schema'

import { createKnobBinding } from './knob-binding.js'

const boxSchema = defineComponent({
  type: 'box',
  props: field.object({
    padding: field
      .number({ label: 'Padding top' })
      .min(0)
      .max(100)
      .multipleOf(2),
    margin: field.number(),
  }),
  defaultValues: () => ({ padding: 8, margin: 4 }),
  editor: {
    spacing: [
      { field: 'padding', side: 'top' },
      { field: 'margin', side: 'bottom', placement: 'outside', unit: 'rem' },
    ],
  },
})

const bareSchema = defineComponent({
  type: 'bare',
  props: field.object({ padding: field.number().optional() }),
  editor: { spacing: [{ field: 'padding', side: 'top' }] },
})

const registry = { box: boxSchema, bare: bareSchema } satisfies SchemaRegistry

type ErasedKnob = SpacingKnob<Record<string, unknown>>

function setup() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  const nodeId = doc.addNode('root', 'box', {})
  const knobs = boxSchema.editor!.spacing! as unknown as readonly ErasedKnob[]
  const defaults = boxSchema.defaultValues!() as Record<string, unknown>
  const bind = (
    knob: ErasedKnob,
    d: Record<string, unknown> | undefined = defaults,
  ) => createKnobBinding(doc, nodeId, boxSchema, knob, d)
  return { doc, nodeId, knobs, defaults, bind }
}

describe('createKnobBinding', () => {
  it('derives key, placement default and field-meta label', () => {
    const { knobs, bind } = setup()
    const binding = bind(knobs[0]!)
    expect(binding.key).toBe('padding:top:inside')
    expect(binding.placement).toBe('inside')
    expect(binding.label).toBe('Padding top')
  })

  it('infers min, max and step from the number field checks', () => {
    const { knobs, bind } = setup()
    const constrained = bind(knobs[0]!)
    expect(constrained.min).toBe(0)
    expect(constrained.max).toBe(100)
    expect(constrained.step).toBe(2)
    const unconstrained = bind(knobs[1]!)
    expect(unconstrained.min).toBeUndefined()
    expect(unconstrained.max).toBeUndefined()
    expect(unconstrained.step).toBeUndefined()
  })

  it('formats the badge with the label and unit', () => {
    const { knobs, bind } = setup()
    expect(bind(knobs[0]!).formatLabel(12)).toBe('Padding top: 12px')
    expect(bind(knobs[1]!).formatLabel(2)).toBe('margin: 2rem')
  })

  it('reads the stored value and writes through the doc', () => {
    const { doc, nodeId, knobs, bind } = setup()
    const binding = bind(knobs[0]!)
    expect(binding.read()).toBe(8)
    binding.write(24)
    expect(binding.read()).toBe(24)
    expect(doc.getNodeField(nodeId, 'padding')).toBe(24)
  })

  it('falls back to the schema default when the field is missing', () => {
    const { doc } = setup()
    const bareId = doc.addNode('root', 'bare', {})
    const knob = bareSchema.editor!.spacing![0] as unknown as ErasedKnob
    expect(doc.getNodeField(bareId, 'padding')).toBeUndefined()
    expect(
      createKnobBinding(doc, bareId, bareSchema, knob, { padding: 8 }).read(),
    ).toBe(8)
    expect(createKnobBinding(doc, bareId, bareSchema, knob).read()).toBe(0)
  })

  it('notifies subscribers on prop changes until unsubscribed', () => {
    const { knobs, bind } = setup()
    const binding = bind(knobs[0]!)
    const callback = vi.fn()
    const unsubscribe = binding.subscribe(callback)
    binding.write(10)
    expect(callback).toHaveBeenCalled()
    const calls = callback.mock.calls.length
    unsubscribe()
    binding.write(12)
    expect(callback.mock.calls.length).toBe(calls)
  })

  it('coalesces a drag session into a single undo step', () => {
    const { doc, nodeId, knobs, bind } = setup()
    const binding = bind(knobs[0]!)
    const session = binding.beginDragSession()
    binding.write(20)
    binding.write(40)
    session.end()
    expect(doc.getNodeField(nodeId, 'padding')).toBe(40)
    doc.undoManager.undo()
    expect(doc.getNodeField(nodeId, 'padding')).toBe(8)
  })
})
