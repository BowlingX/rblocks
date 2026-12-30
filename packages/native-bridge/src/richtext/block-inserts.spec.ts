// @vitest-environment jsdom
import { DisposableEditor } from '@rblocks/core/internal/tiptap/__fixtures__/disposable-editor.js'
import { blockIds } from '@rblocks/core/internal/tiptap/blocks/index.js'
import { buildExtensions } from '@rblocks/core/internal/tiptap/extensions/extensions.js'
import { describe, expect, it } from 'vitest'

import { addBlock, cellColorsOf, runTable } from './block-inserts.js'

const editor = () =>
  new DisposableEditor({
    element: document.createElement('div'),
    extensions: buildExtensions({ tables: true }),
  })

const table = {
  at: null,
  block: { kind: 'table', rows: 2, columns: 2, header: true },
} as const

describe('blocks named by their ids', () => {
  const line = { kind: 'heading1' } as const

  it('are added beside one that moved, and at the caret once it is gone', () => {
    using shown = editor()
    addBlock(shown, {}, { at: null, block: { kind: 'blockquote' } })
    const [quote] = blockIds(shown)
    shown.commands.insertContentAt(0, { type: 'paragraph' })
    addBlock(shown, {}, { at: { beside: quote!, isAfter: true }, block: line })
    const types = () => shown.getJSON().content?.map(({ type }) => type)
    expect(types()).toEqual(['paragraph', 'blockquote', 'heading'])
    shown.commands.setContent({ type: 'doc', content: [{ type: 'paragraph' }] })
    addBlock(
      shown,
      {},
      { at: { beside: quote! + 99, isAfter: true }, block: line },
    )
    expect(types()).toEqual(['heading'])
  })

  it('take table commands until the table is gone', () => {
    using shown = editor()
    addBlock(shown, { tables: {} }, table)
    const [id] = blockIds(shown)
    shown.commands.insertContentAt(0, { type: 'paragraph' })
    const command = { type: 'deleteTable' } as const
    expect(runTable(shown, { table: id!, command })).toBe(true)
    expect(runTable(shown, { table: id!, command })).toBe(false)
  })
})

describe('tables', () => {
  it('go into a field that takes them', () => {
    using shown = editor()
    expect(addBlock(shown, { tables: {} }, table)).toBe(true)
    expect(shown.getJSON().content?.[0]?.type).toBe('table')
  })

  it('stay out of any other field, with their colors', () => {
    using shown = editor()
    expect(addBlock(shown, {}, table)).toBe(false)
    expect(cellColorsOf(shown, {})).toEqual([])
  })

  it('offer the colors as the field names them and as they draw', () => {
    using shown = editor()
    const colors = [
      { label: 'Sand', value: '#fef3c7' },
      { label: 'Brand', value: 'var(--brand)', swatch: '#0d9488' },
    ] as const
    document.body.append(shown.view.dom.parentElement!)
    expect(cellColorsOf(shown, { tables: { colors } })).toEqual([
      { label: 'Sand', value: '#fef3c7', swatch: 'rgb(254, 243, 199)' },
      { label: 'Brand', value: 'var(--brand)', swatch: 'rgb(13, 148, 136)' },
    ])
  })
})
