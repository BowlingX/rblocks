import { expect, it } from 'vitest'

import { withRefs } from './refs.js'

const refs = new Map([
  ['s', 'n1'],
  ['h', 'n2'],
])

it('swaps the @ref addresses of an op for the ids of the nodes created so far', () => {
  expect(
    withRefs({ op: 'add_component', parent: '@s:slides', type: 'hero' }, refs),
  ).toMatchObject({ parent: 'n1:slides' })
  expect(
    withRefs({ op: 'move', node: '@h', target: '@s', position: 'after' }, refs),
  ).toMatchObject({ node: 'n2', target: 'n1' })
  expect(withRefs({ op: 'delete', node: '@missing' }, refs)).toMatchObject({
    node: '@missing',
  })
})
