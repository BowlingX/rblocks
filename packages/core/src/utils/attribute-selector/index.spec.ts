import { describe, expect, it } from 'vitest'

import { attributeSelector } from './index.js'

const HOSTILE_IDS = [
  'x"], *, [a="',
  'quote"inside',
  'back\\slash',
  'line\nbreak',
  'carriage\rreturn',
  'form\ffeed',
  "single'quote",
  'bracket]',
]

describe('attributeSelector', () => {
  it('leaves ordinary ids untouched', () => {
    expect(attributeSelector('data-node-id', 'node-1')).toBe(
      '[data-node-id="node-1"]',
    )
  })

  it.each(HOSTILE_IDS)('matches only the element carrying %j', (id) => {
    const root = document.createElement('div')
    const decoy = document.createElement('div')
    decoy.dataset['nodeId'] = 'decoy'
    const target = document.createElement('div')
    target.dataset['nodeId'] = id
    root.append(decoy, target)

    const matches = root.querySelectorAll(attributeSelector('data-node-id', id))

    expect([...matches]).toEqual([target])
  })
})
