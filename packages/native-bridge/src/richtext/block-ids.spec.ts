// @vitest-environment jsdom
import { DisposableEditor } from '@rblocks/core/internal/tiptap/__fixtures__/disposable-editor.js'
import { pm } from '@rblocks/core/internal/tiptap/__fixtures__/pm-builder.js'
import { buildExtensions } from '@rblocks/core/tiptap/schema'
import { expect, it } from 'vitest'

import { blockIds, blockIndex } from './block-ids.js'

const open = (...lines: string[]) =>
  new DisposableEditor({
    element: document.createElement('div'),
    extensions: buildExtensions(),
    content: pm.doc(...lines.map((line) => pm.p(line))),
  })

it('keeps the ids of blocks others are added and removed around', () => {
  using editor = open('one', 'two', 'three')
  const [one, two, three] = blockIds(editor)
  editor.commands.insertContentAt(0, [pm.p('zero'), pm.p('half')])
  expect(blockIds(editor).slice(2)).toEqual([one, two, three])
  expect(blockIndex(editor, two!)).toBe(3)
  editor.commands.deleteRange({ from: 0, to: 6 })
  expect(blockIndex(editor, two!)).toBe(2)
})

it('keeps the id of a block while it is edited, and drops one that is gone', () => {
  using editor = open('one', 'two', 'three')
  const ids = blockIds(editor)
  editor.commands.insertContentAt(8, 'x')
  expect(blockIds(editor)).toEqual(ids)
  editor.commands.deleteRange({ from: 0, to: 5 })
  expect(blockIds(editor)).toEqual(ids.slice(1))
  expect(blockIndex(editor, ids[0]!)).toBeUndefined()
})

it('keeps the ids when a synced change writes the whole document again', () => {
  using editor = open('one', 'two')
  const ids = blockIds(editor)
  const { tr, doc, schema } = editor.state
  const added = schema.nodes['paragraph']!.create()
  editor.view.dispatch(
    tr.replaceWith(0, doc.content.size, [added, doc.child(0), doc.child(1)]),
  )
  expect(blockIds(editor).slice(1)).toEqual(ids)
})
