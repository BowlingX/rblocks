import { describe, expect, it } from 'vitest'

import { createPanelDocument } from '#__fixtures__/demo-document.js'

import { knobBindingOf, knobBindingsOf, spacingKnobOf } from './node-knobs.js'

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
