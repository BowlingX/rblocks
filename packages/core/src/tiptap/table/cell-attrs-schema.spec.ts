import { getSchema } from '@tiptap/core'
import { expect, it } from 'vitest'

import { buildExtensions } from '#tiptap/extensions'

import { tableCellAttrsSchema } from './cell-attrs-schema.js'

it.each(['tableCell', 'tableHeader'])(
  'knows every attribute of a %s',
  (name) => {
    const { attrs } = getSchema(buildExtensions()).nodes[name]!.spec
    expect(Object.keys(tableCellAttrsSchema.shape).toSorted()).toEqual(
      Object.keys(attrs!).toSorted(),
    )
  },
)

it.each([
  ['nothing', {}],
  ['the defaults', { colspan: 1, rowspan: 1, colwidth: null, align: null }],
  ['a merged cell with widths', { colspan: 2, colwidth: [120, null] }],
  ['a color of the page', { background: 'var(--brand)' }],
])('takes %s', (_label, attrs) => {
  expect(tableCellAttrsSchema.safeParse(attrs).success).toBe(true)
})

it.each([
  ['an attribute cells do not have', { backgroundColor: 'red' }],
  ['a span of nothing', { colspan: 0 }],
  ['a span as text', { rowspan: '2' }],
  ['a span no table has', { colspan: 1_000_000 }],
  ['widths of other columns', { colwidth: [120, 80] }],
  ['more than a color', { background: 'red; position: fixed' }],
])('refuses %s', (_label, attrs) => {
  expect(tableCellAttrsSchema.safeParse(attrs).success).toBe(false)
})
