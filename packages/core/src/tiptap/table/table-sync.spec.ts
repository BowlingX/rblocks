import { render } from '@testing-library/react'
import { type JSONContent } from '@tiptap/core'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { renderRichTextJsonToReact } from '#cms/richtext/render-to-react.jsx'
import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { buildExtensions } from '#tiptap/extensions'
import { CollaborationSync } from '#tiptap/extensions/collaboration-sync.js'

import type { TableAxis } from './table-target.js'

import { blockIds } from '../blocks/block-ids.js'
import { insertBlock } from '../blocks/insert-block.js'
import { runTableCommand } from './table-command.js'

function openShared(ydoc: Y.Doc) {
  return new DisposableEditor({
    element: document.createElement('div'),
    extensions: [
      ...buildExtensions(),
      CollaborationSync.configure({ fragment: ydoc.getXmlFragment('field') }),
    ],
  })
}

/** Two documents that exchange every update until `split`. */
function pair() {
  const docs = [new Y.Doc(), new Y.Doc()] as const
  const [left, right] = docs
  let isSplit = false
  const link = (from: Y.Doc, to: Y.Doc) =>
    from.on('update', (update: Uint8Array, origin: unknown) => {
      if (!isSplit && origin !== 'peer') Y.applyUpdate(to, update, 'peer')
    })
  link(left, right)
  link(right, left)
  return {
    left,
    right,
    split: () => (isSplit = true),
    join() {
      isSplit = false
      Y.applyUpdate(left, Y.encodeStateAsUpdate(right), 'peer')
      Y.applyUpdate(right, Y.encodeStateAsUpdate(left), 'peer')
    },
  }
}

const field = { tables: {} } as const
const grid = { kind: 'table', rows: 3, columns: 3, header: true } as const

const sizes = (content: JSONContent) =>
  content.content
    ?.filter(({ type }) => type === 'table')
    .map((table) => table.content!.map((row) => row.content!.length))

describe('a shared table', () => {
  it('reaches the other editor with its widths and colors', () => {
    const docs = pair()
    using left = openShared(docs.left)
    using right = openShared(docs.right)
    insertBlock(left, field, grid)
    runTableCommand(left, { type: 'colorCells', color: '#00f' })
    expect(right.getHTML()).toContain('data-background="#00f"')
    expect(right.getJSON()).toEqual(left.getJSON())
  })

  it('writes nothing for the widths while someone types', () => {
    const docs = pair()
    using left = openShared(docs.left)
    left.commands.setContent({
      type: 'doc',
      content: [
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableCell',
                  attrs: { colwidth: [120] },
                  content: [{ type: 'paragraph' }],
                },
              ],
            },
          ],
        },
      ],
    })
    const written: string[] = []
    docs.left.getXmlFragment('field').observeDeep((events) => {
      for (const event of events) {
        written.push(...(event as Y.YXmlEvent).attributesChanged)
      }
    })
    left.commands.setTextSelection(4)
    left.view.dispatch(left.state.tr.insertText('typed'))
    expect(left.getText()).toContain('typed')
    expect(written).toEqual([])
  })

  it('stays rectangular after a row and a column were added apart', () => {
    const docs = pair()
    using left = openShared(docs.left)
    using right = openShared(docs.right)
    insertBlock(left, field, grid)
    docs.split()
    const insert = (editor: typeof left, axis: TableAxis) =>
      runTableCommand(
        editor,
        { type: 'insertLine', axis, at: 1 },
        blockIds(editor)[0],
      )
    insert(left, 'row')
    insert(right, 'column')
    docs.join()
    left.view.dispatch(left.state.tr.insertText('x'))
    expect(right.getJSON()).toEqual(left.getJSON())
    expect(sizes(left.getJSON())).toEqual([[4, 4, 4, 4]])
  })
})

describe('a published table', () => {
  it('renders its widths, spans and colors', () => {
    const cell = (attrs: object, text: string) => ({
      type: 'tableCell',
      attrs,
      content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
    })
    const { container } = render(
      renderRichTextJsonToReact(
        {
          type: 'doc',
          content: [
            {
              type: 'table',
              content: [
                {
                  type: 'tableRow',
                  content: [
                    cell(
                      {
                        colwidth: [120],
                        background: 'var(--brand)',
                      },
                      'a',
                    ),
                    cell({ colwidth: [80], rowspan: 2 }, 'b'),
                  ],
                },
                {
                  type: 'tableRow',
                  content: [cell({ colwidth: [120] }, 'c')],
                },
              ],
            },
          ],
        },
        undefined,
        { table: 'site-table', tableCell: 'site-cell' },
      ),
    )
    expect(container.querySelector('table')?.style.width).toBe('200px')
    expect(container.querySelector('table')?.className).toBe('site-table')
    expect(
      [...container.querySelectorAll('col')].map((c) => c.style.width),
    ).toEqual(['120px', '80px'])
    const cells = [...container.querySelectorAll('td')]
    expect(cells.map(({ rowSpan }) => rowSpan)).toEqual([1, 2, 1])
    expect(cells[0]?.style.backgroundColor).toBe('var(--brand)')
    expect(cells[0]?.className).toBe('site-cell')
  })
})
