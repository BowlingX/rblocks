import { expect, it } from 'vitest'

import { ITEM_ID_KEY } from '#yjs'

import { mergeFormChanges } from './form-merge.js'

const item = (id: string, name = id) => ({ [ITEM_ID_KEY]: id, name })

it('applies the form list changes over items a collaborator added or removed', () => {
  const base = [item('a'), item('b'), item('c')]
  const form = [item('a', 'A'), item('c'), { name: 'new' }]
  const live = [item('a'), item('x'), item('b')]

  expect(mergeFormChanges(base, form, live)).toEqual([
    item('a', 'A'),
    item('x'),
    { name: 'new' },
  ])
})

it('lets the form win where both changed the same value', () => {
  expect(
    mergeFormChanges(
      { title: 'base', body: 'base' },
      { title: 'form', body: 'base' },
      { title: 'live', body: 'live' },
    ),
  ).toEqual({ title: 'form', body: 'live' })
})
