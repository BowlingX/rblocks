// @vitest-environment jsdom
import type { JSONContent } from '@tiptap/core'

import { TextSelection } from '@tiptap/pm/state'
import { CellSelection } from '@tiptap/pm/tables'
import { describe, expect, it, vi } from 'vitest'

import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import { buildExtensions } from '#tiptap/extensions'

const cell = (...lines: string[]): JSONContent => ({
  type: 'tableCell',
  content: lines.map((line) => pm.p(line)),
})

function open(text: string, direction: 'ltr' | 'rtl') {
  const element = document.createElement('div')
  element.dir = direction
  document.body.append(element)
  const editor = new DisposableEditor({
    element,
    extensions: buildExtensions({ tables: true }),
    content: {
      type: 'doc',
      content: [
        {
          type: 'table',
          content: [
            { type: 'tableRow', content: [cell('one', 'more'), cell('two')] },
            { type: 'tableRow', content: [cell('three'), cell('four')] },
          ],
        },
      ],
    },
  })
  editor.state.doc.descendants((node, pos) => {
    if (node.text === text) editor.commands.setTextSelection(pos + text.length)
  })
  return editor
}

/** Whether anything but the browser took the key. */
function press(
  editor: DisposableEditor,
  side: 'Left' | 'Right',
  shift = false,
) {
  const { view } = editor
  vi.spyOn(view, 'endOfTextblock').mockImplementation(
    (direction) => direction === side.toLowerCase(),
  )
  const event = new KeyboardEvent('keydown', {
    key: `Arrow${side}`,
    shiftKey: shift,
  })
  return (
    view.someProp('handleKeyDown', (handle) => handle(view, event)) === true
  )
}

/** The selected cells' text, else the caret's line and the place in it. */
function selected({ state: { selection } }: DisposableEditor) {
  if (selection instanceof CellSelection) {
    const cells: string[] = []
    selection.forEachCell((node) => cells.push(node.textContent))
    return cells
  }
  const { parent, parentOffset } = (selection as TextSelection).$head
  return `${parent.textContent}:${parentOffset}`
}

describe('arrow keys from right to left', () => {
  it('go on to the next line, column and row on the left, and back on the right', () => {
    using editor = open('one', 'rtl')
    const passed = ['Left', 'Left', 'Left', 'Right', 'Right'] as const
    const places = passed.map((side) => {
      expect(press(editor, side)).toBe(true)
      return selected(editor)
    })
    expect(places).toEqual(['more:0', 'two:0', 'three:0', 'two:3', 'more:4'])
  })

  it('select cells with Shift, up to the last column', () => {
    using editor = open('more', 'rtl')
    press(editor, 'Left', true)
    expect(selected(editor)).toEqual(['onemore', 'two'])
    press(editor, 'Left', true)
    expect(selected(editor)).toEqual(['onemore', 'two'])
    press(editor, 'Right', true)
    expect(selected(editor)).toEqual(['onemore'])
  })

  it('extend the text to the next line of the same cell with Shift', () => {
    using editor = open('one', 'rtl')
    press(editor, 'Left', true)
    const { $anchor, $head } = editor.state.selection
    expect(
      [$anchor.parent, $head.parent].map((line) => line.textContent),
    ).toEqual(['one', 'more'])
  })

  it('leave a table from left to right to the library', () => {
    using editor = open('more', 'ltr')
    press(editor, 'Right')
    expect(selected(editor)).toBe('two:0')
  })
})
