import { expect, it } from 'vitest'

import { makeDoc } from './__fixtures__/runtime-check-doc.js'
import { nodeRevision } from './node-revision.js'

it('moves with every change to the props', () => {
  const doc = makeDoc()
  const range = doc.addNode('root', 'range', {
    label: 'a',
    tags: [{ title: 'x' }, { title: 'y' }],
  })
  const seen = new Set([nodeRevision(doc, range)])

  doc.setNodeField(range, 'label', 'b')
  seen.add(nodeRevision(doc, range))
  doc.setNodeField(range, 'tags.0.title', 'z')
  seen.add(nodeRevision(doc, range))

  expect(seen.size).toBe(3)
})

it('has none for a slot or a node that is gone', () => {
  const doc = makeDoc()
  const slider = doc.addNode('root', 'slider')

  expect(nodeRevision(doc, `${slider}:slides`)).toBeNull()
  expect(nodeRevision(doc, 'node-gone')).toBeNull()
})
