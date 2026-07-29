import { describe, expect, it } from 'vitest'

import { withEditingAffordances } from './variants-ui-schema.js'

const BASE = { variants: { 'ui:options': { copyable: false } } }

describe('withEditingAffordances', () => {
  it('leaves the schema untouched for an editor who may manage variants', () => {
    expect(withEditingAffordances(BASE, true)).toBe(BASE)
  })

  it('turns off add, remove and reorder otherwise', () => {
    expect(withEditingAffordances(BASE, false)['variants']).toEqual({
      'ui:options': {
        copyable: false,
        addable: false,
        removable: false,
        orderable: false,
      },
    })
  })

  it('does not mutate the schema it was given', () => {
    withEditingAffordances(BASE, false)

    expect(BASE.variants['ui:options']).toEqual({ copyable: false })
  })

  it('copes with an array field that carries no options yet', () => {
    expect(withEditingAffordances({}, false)['variants']).toEqual({
      'ui:options': {
        addable: false,
        removable: false,
        orderable: false,
      },
    })
  })
})
