import { describe, expect, it } from 'vitest'

import { createPanelDocument } from '#__fixtures__/demo-document.js'

import {
  knobBindingOf,
  knobBindingsOf,
  knobValue,
  spacingKnobOf,
} from './node-knobs.js'

describe('knobBindingsOf', () => {
  it("binds the component's knobs once per node, and none for components or slots without them", () => {
    const { doc, ids } = createPanelDocument()
    const knobs = knobBindingsOf(doc, ids.panel)
    expect(knobs.map(({ key }) => key)).toEqual(['paddingTop:top:inside'])
    expect(knobBindingsOf(doc, ids.panel)).toBe(knobs)
    expect(knobBindingsOf(doc, ids.container)).toEqual([])
    expect(knobBindingsOf(doc, `${ids.container}:items`)).toEqual([])
    expect(knobBindingOf(doc, ids.panel, 'margin')).toBeUndefined()
  })
})

describe('spacingKnobOf', () => {
  it('reports the value with the formatted text and the bounds of the field', () => {
    const { doc, ids } = createPanelDocument()
    const knob = knobBindingOf(doc, ids.panel, 'paddingTop:top:inside')!
    expect(spacingKnobOf(knob)).toEqual({
      key: 'paddingTop:top:inside',
      side: 'top',
      placement: 'inside',
      label: 'Padding top',
      min: 0,
      max: 64,
      step: 4,
      value: 16,
      text: 'Padding top: 16px',
    })
  })
})

describe('knobValue', () => {
  it('rounds to the step and keeps the value within the bounds', () => {
    const { doc, ids } = createPanelDocument()
    const knob = knobBindingOf(doc, ids.panel, 'paddingTop:top:inside')!
    expect(knobValue(knob, 30)).toBe(32)
    expect(knobValue(knob, 29.9)).toBe(28)
    expect(knobValue(knob, -8)).toBe(0)
    expect(knobValue(knob, 100)).toBe(64)
  })

  it('rounds to whole numbers without a step and stays at or above zero without a minimum', () => {
    const { doc, ids } = createPanelDocument()
    const knob = {
      ...knobBindingOf(doc, ids.panel, 'paddingTop:top:inside')!,
      min: undefined,
      max: undefined,
      step: undefined,
    }
    expect(knobValue(knob, 12.4)).toBe(12)
    expect(knobValue(knob, -3)).toBe(0)
    expect(knobValue(knob, 900)).toBe(900)
  })
})
