import type { JSONContent } from '@tiptap/core'

import { TextSelection } from '@tiptap/pm/state'
import { CellSelection, fixTables, TableMap } from '@tiptap/pm/tables'
import { describe, expect, it, vi } from 'vitest'

import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import {
  blockIds,
  insertableBlocks,
  insertBlock,
  measureBlocks,
} from '#tiptap/blocks'
import {
  buildExtensions,
  type BuildExtensionsOptions,
} from '#tiptap/extensions'

import { cellColors, isCellColor } from './cell-color.js'
import {
  previewColumn,
  runTableCommand,
  type TableCommand,
} from './table-command.js'
import { measureTables, selectedCellsRect } from './table-geometry.js'
import {
  emptyLinesAtEnd,
  joinedLines,
  selectedCells,
  tableAt,
  tablesIn,
} from './table-target.js'

type Cell = string | JSONContent

const text = (value: string) =>
  value ? pm.p(value) : { type: 'paragraph' as const }

const cell = (
  content: string,
  attrs = {},
  type = 'tableCell',
): JSONContent => ({
  type,
  attrs,
  content: [text(content)],
})

const head = (content: string) => cell(content, {}, 'tableHeader')

const table = (...rows: Cell[][]): JSONContent => ({
  type: 'table',
  content: rows.map((cells) => ({
    type: 'tableRow',
    content: cells.map((content) =>
      typeof content === 'string' ? cell(content) : content,
    ),
  })),
})

function open(
  content: JSONContent,
  options: BuildExtensionsOptions = {},
): DisposableEditor {
  return new DisposableEditor({
    element: document.createElement('div'),
    extensions: buildExtensions(options),
    content: { type: 'doc', content: [content] },
  })
}

/** The cells' text by row, header cells in brackets, a cell under a merged one as a dot. */
function shown(editor: DisposableEditor, index = 0) {
  const target = tableAt(editor.state.doc, index)
  if (!target) return null
  const { map, node } = target
  const seen = new Set<number>()
  const rows: string[] = []
  for (let row = 0; row < map.height; row++) {
    const line = map.map
      .slice(row * map.width, (row + 1) * map.width)
      .map((offset) => {
        if (seen.has(offset)) return '.'
        seen.add(offset)
        const at = node.nodeAt(offset)!
        const content = at.textContent || '-'
        return at.type.name === 'tableHeader' ? `[${content}]` : content
      })
    rows.push(line.join(' '))
  }
  return rows
}

function placeColumns(editor: DisposableEditor, edges: readonly number[]) {
  const cells = editor.view.dom.querySelectorAll('tr:first-child > *')
  for (const [index, element] of [...cells].entries()) {
    const sides = [edges[index]!, edges[index + 1]!]
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(Math.min(...sides), 0, Math.abs(sides[1]! - sides[0]!), 40),
    )
  }
}

const shownWidths = (editor: DisposableEditor) =>
  [...editor.view.dom.querySelectorAll('col')].map(({ style }) => style.width)

const run = (editor: DisposableEditor, command: TableCommand) =>
  runTableCommand(editor, command, blockIds(editor)[0])

/** In the page, as only there its direction computes. */
function openRightToLeft(...rows: Cell[][]) {
  const editor = open(table(...rows))
  const root = editor.view.dom.parentElement!
  root.dir = 'rtl'
  document.body.append(root)
  return editor
}

const letters = () => table(['a', 'b', 'c'], ['d', 'e', 'f'], ['g', 'h', 'i'])

const withHeader = () => table([head('a'), head('b')], ['c', 'd'], ['e', 'f'])

const withMerged = () =>
  table([cell('a', { rowspan: 2 }), 'b'], ['c'], ['d', 'e'])

describe('moving lines', () => {
  it('moves rows down and up and selects them where they land', () => {
    using editor = open(letters())
    const lines = { axis: 'row', from: 0, to: 0 } as const
    expect(run(editor, { type: 'moveLines', ...lines, target: 3 })).toBe(true)
    expect(shown(editor)).toEqual(['d e f', 'g h i', 'a b c'])
    expect(selectedCells(editor.state, tableAt(editor.state.doc, 0)!)).toEqual({
      top: 2,
      bottom: 3,
      left: 0,
      right: 3,
    })
    run(editor, { type: 'moveLines', axis: 'row', from: 1, to: 2, target: 0 })
    expect(shown(editor)).toEqual(['g h i', 'a b c', 'd e f'])
  })

  it('moves columns with everything in them', () => {
    using editor = open(letters())
    run(editor, {
      type: 'moveLines',
      axis: 'column',
      from: 0,
      to: 1,
      target: 3,
    })
    expect(shown(editor)).toEqual(['c a b', 'f d e', 'i g h'])
  })

  it('keeps the header on the first row', () => {
    using editor = open(withHeader())
    run(editor, { type: 'moveLines', axis: 'row', from: 0, to: 0, target: 2 })
    expect(shown(editor)).toEqual(['[c] [d]', 'a b', 'e f'])
  })

  it('refuses a move that cuts a merged cell or goes nowhere', () => {
    using editor = open(withMerged())
    const move = (from: number, target: number) =>
      run(editor, { type: 'moveLines', axis: 'row', from, to: from, target })
    expect(move(0, 3)).toBe(false)
    expect(move(2, 1)).toBe(false)
    expect(move(2, 2)).toBe(false)
    expect(move(2, 0)).toBe(true)
    expect(shown(editor)).toEqual(['d e', 'a b', '. c'])
  })
})

describe('adding, copying and deleting lines', () => {
  it('adds lines at any boundary, with the header kept on the edge', () => {
    using editor = open(withHeader())
    run(editor, { type: 'insertLine', axis: 'row', at: 0 })
    expect(shown(editor)).toEqual(['[-] [-]', 'a b', 'c d', 'e f'])
    run(editor, { type: 'insertLine', axis: 'column', at: 2 })
    expect(shown(editor)![0]).toBe('[-] [-] [-]')
  })

  it('puts the caret in the new line', () => {
    using editor = open(letters())
    run(editor, { type: 'insertLine', axis: 'row', at: 1 })
    editor.view.dispatch(editor.state.tr.insertText('new'))
    expect(shown(editor)![1]).toBe('new - -')
  })

  it('copies lines after themselves', () => {
    using editor = open(letters())
    run(editor, { type: 'duplicateLines', axis: 'column', from: 1, to: 1 })
    expect(shown(editor)).toEqual(['a b b c', 'd e e f', 'g h h i'])
  })

  it('deletes lines through merged cells, and the table with its last line', () => {
    using editor = open(withMerged())
    run(editor, { type: 'deleteLines', axis: 'row', from: 0, to: 0 })
    expect(shown(editor)).toEqual(['a c', 'd e'])
    run(editor, { type: 'deleteLines', axis: 'column', from: 0, to: 1 })
    expect(editor.getJSON().content).toEqual([
      expect.objectContaining({ type: 'paragraph' }),
    ])
  })

  it('gives a table that is only its header plain lines', () => {
    using row = open(table([head('a'), head('b')]))
    run(row, { type: 'insertLine', axis: 'row', at: 1 })
    expect(shown(row)).toEqual(['[a] [b]', '- -'])
    using column = open(table([head('a')], [head('b')]))
    run(column, { type: 'insertLine', axis: 'column', at: 1 })
    expect(shown(column)).toEqual(['[a] -', '[b] -'])
    using cells = open(table([head('a'), head('b')]))
    run(cells, { type: 'toggleHeader', axis: 'row' })
    expect(shown(cells)).toEqual(['a b'])
  })

  it('grows to a count and shrinks by empty lines only', () => {
    using editor = open(table(['a', 'b']))
    const steps = vi.fn()
    editor.on('update', steps)
    run(editor, { type: 'setSize', rows: 3, columns: 5 })
    expect(shown(editor)).toEqual(['a b - - -', '- - - - -', '- - - - -'])
    expect(steps).toHaveBeenCalledOnce()
    run(editor, { type: 'setSize', rows: 1, columns: 1 })
    expect(shown(editor)).toEqual(['a b'])
    expect(run(editor, { type: 'setSize', rows: 1, columns: 2 })).toBe(false)
  })

  it('grows to 50 lines at most, and leaves a longer table as long', () => {
    using editor = open(table(['a']))
    run(editor, { type: 'setSize', rows: 90, columns: 1 })
    expect(shown(editor)).toHaveLength(50)
    run(editor, { type: 'insertLine', axis: 'row', at: 50 })
    run(editor, { type: 'setSize', rows: 90, columns: 2 })
    expect(shown(editor)).toHaveLength(51)
  })
})

describe('the lines of a table', () => {
  const linesOf = (content: JSONContent) => {
    using editor = open(content)
    const target = tableAt(editor.state.doc, 0)!
    return {
      joined: [joinedLines(target, 'row'), joinedLines(target, 'column')],
      empty: [
        emptyLinesAtEnd(target, 'row'),
        emptyLinesAtEnd(target, 'column'),
      ],
    }
  }

  it('are joined where a merged cell reaches across', () => {
    const block = cell('a', { rowspan: 3, colspan: 2 })
    expect(linesOf(table([block, 'b'], ['c'], ['d'], ['e', 'f', 'g']))).toEqual(
      {
        joined: [[1, 2], [1]],
        empty: [0, 0],
      },
    )
  })

  it('count as empty at the end up to a merged cell', () => {
    const block = cell('', { rowspan: 2 })
    expect(
      linesOf(table(['a', 'b', ''], [block, '', ''], ['', ''], ['', '', ''])),
    ).toEqual({ joined: [[2], []], empty: [1, 1] })
    expect(linesOf(table(['', ''], ['', ''])).empty).toEqual([2, 2])
  })
})

describe('cells', () => {
  const block = (editor: DisposableEditor) =>
    run(editor, {
      type: 'selectCells',
      from: { row: 1, column: 1 },
      to: { row: 0, column: 0 },
    })

  it('selects a block of cells from any corner', () => {
    using editor = open(letters())
    expect(block(editor)).toBe(true)
    expect(editor.state.selection).toBeInstanceOf(CellSelection)
    expect(selectedCells(editor.state, tableAt(editor.state.doc, 0)!)).toEqual({
      top: 0,
      left: 0,
      bottom: 2,
      right: 2,
    })
  })

  it('merges and splits', () => {
    using editor = open(letters())
    block(editor)
    expect(run(editor, { type: 'mergeCells' })).toBe(true)
    expect(shown(editor)).toEqual(['abde . c', '. . f', 'g h i'])
    expect(run(editor, { type: 'splitCell' })).toBe(true)
    expect(shown(editor)).toEqual(['abde - c', '- - f', 'g h i'])
  })

  it('clears, colors and turns cells into header cells', () => {
    using editor = open(letters())
    block(editor)
    run(editor, { type: 'colorCells', color: 'var(--brand)' })
    run(editor, { type: 'toggleHeaderCells' })
    run(editor, { type: 'clearCells' })
    expect(shown(editor)).toEqual(['[-] [-] c', '[-] [-] f', 'g h i'])
    expect(editor.getHTML()).toContain('data-background="var(--brand)"')
  })

  it('works on the cell of a caret', () => {
    using editor = open(letters())
    editor.view.dispatch(
      editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 4)),
    )
    run(editor, { type: 'clearCells' })
    expect(shown(editor)![0]).toBe('- b c')
    editor.view.dispatch(editor.state.tr.insertText('x'))
    expect(shown(editor)![0]).toBe('x b c')
  })
})

describe('headers', () => {
  it('switches the first row and column on their own', () => {
    using editor = open(table(['a', 'b'], ['c', 'd']))
    run(editor, { type: 'toggleHeader', axis: 'row' })
    run(editor, { type: 'toggleHeader', axis: 'column' })
    expect(shown(editor)).toEqual(['[a] [b]', '[c] d'])
    run(editor, { type: 'toggleHeader', axis: 'row' })
    expect(shown(editor)).toEqual(['[a] b', '[c] d'])
  })
})

describe('cell colors', () => {
  it('takes any CSS color and nothing beside it', () => {
    for (const color of [
      'var(--brand, #fff8)',
      'oklch(0.9 0.05 180 / 40%)',
      'color-mix(in oklab, var(--brand) 18%, transparent)',
      'light-dark(rebeccapurple, #abc)',
    ]) {
      expect(isCellColor(color)).toBe(true)
    }
    for (const color of ['red; position: fixed', 'red}', 'red/*', '"red"', 4]) {
      expect(isCellColor(color)).toBe(false)
    }
  })

  it('offers the tints until a field names its own', () => {
    const own = [{ label: 'Brand', value: 'var(--brand)' }]
    expect(cellColors(null)).toEqual([])
    expect(cellColors({})).toHaveLength(9)
    expect(cellColors({ colors: own })).toBe(own)
  })
})

describe('column widths', () => {
  it('keeps room for every column without one', () => {
    using editor = open(
      table([cell('a', { colwidth: [120] }), cell('b'), cell('c')]),
    )
    const shownTable = editor.view.dom.querySelector('table')!
    expect(shownTable.style.minWidth).toBe('312px')
    expect(editor.getHTML()).toContain('min-width: 312px')
    run(editor, { type: 'fitColumns' })
    expect(shownTable.style.minWidth).toBe('288px')
  })

  it('leaves the other columns alone through every step of a resize', () => {
    using editor = open(table(['a', 'b', 'c']))
    const shownTable = editor.view.dom.querySelector('table')!
    const columns = [...shownTable.querySelectorAll('col')]
    const widthOf = (index: number) =>
      Number(columns[index]!.style.width.replace('px', '')) || 180
    const widths = () => columns.map((_, index) => widthOf(index))
    // As WebKit lays out collapsed borders: the table takes half a border more than its cells on each side.
    const BORDER = 2
    vi.spyOn(shownTable, 'getBoundingClientRect').mockImplementation(
      () =>
        new DOMRect(
          0,
          0,
          widths().reduce((sum, width) => sum + width, BORDER),
          40,
        ),
    )
    for (const [index, element] of [
      ...shownTable.querySelectorAll('td'),
    ].entries()) {
      vi.spyOn(element, 'getBoundingClientRect').mockImplementation(() => {
        const left = widths()
          .slice(0, index)
          .reduce((sum, width) => sum + width, BORDER / 2)
        return new DOMRect(left, 0, widthOf(index), 40)
      })
    }
    const [id] = blockIds(editor)
    for (let width = 181; width <= 200; width++) {
      previewColumn(editor, id!, { column: 1, width })
    }
    expect(widths()).toEqual([180, 200, 180])
    expect(editor.getHTML()).not.toContain('colwidth')
    expect(previewColumn(editor, id!, null)).toBe(true)
    expect(widths()).toEqual([180, 180, 180])
    run(editor, { type: 'resizeColumn', column: 1, width: 200 })
    const stored = editor.getHTML().matchAll(/ colwidth="(\d+)"/gu)
    expect([...stored].map(([, width]) => width)).toEqual(['180', '200', '180'])
  })

  it('ends the preview of a resize back to the stored width', () => {
    const widths = [120, 80]
    using editor = open(
      table(widths.map((width) => cell('a', { colwidth: [width] }))),
    )
    placeColumns(editor, [0, 120, 200])
    previewColumn(editor, blockIds(editor)[0]!, { column: 0, width: 150 })
    expect(shownWidths(editor)).toEqual(['150px', '80px'])
    expect(run(editor, { type: 'resizeColumn', column: 0, width: 120 })).toBe(
      true,
    )
    expect(shownWidths(editor)).toEqual(['120px', '80px'])
  })

  it('are positive from right to left, where the edges descend', () => {
    using editor = openRightToLeft(['a', 'b', 'c'])
    placeColumns(editor, [300, 200, 100, 0])
    expect(measureTables(editor)[0]?.columns).toEqual([300, 200, 100, 0])
    expect(measureBlocks(editor)[0]?.isRightToLeft).toBe(true)
    run(editor, { type: 'resizeColumn', column: 0, width: 150 })
    const stored = editor.getHTML().matchAll(/ colwidth="(-?\d+)"/gu)
    expect([...stored].map(([, width]) => width)).toEqual(['150', '100', '100'])
  })

  it('goes back to sharing the room', () => {
    using editor = open(
      table([cell('a', { colwidth: [120] }), cell('b', { colwidth: [80] })]),
    )
    expect(run(editor, { type: 'fitColumns' })).toBe(true)
    expect(editor.getHTML()).not.toContain('colwidth')
  })
})

describe('insertBlock', () => {
  const field = { assets: {}, tables: {} } as const
  const small = { kind: 'table', rows: 2, columns: 2, header: true } as const

  it('takes the place of an empty line and leaves one after a table at the end', () => {
    using editor = open(text(''))
    expect(insertBlock(editor, field, small)).toBe(true)
    expect(shown(editor)).toEqual(['[-] [-]', '- -'])
    expect(editor.state.doc.childCount).toBe(2)
    editor.view.dispatch(editor.state.tr.insertText('first'))
    expect(shown(editor)![0]).toBe('[first] [-]')
  })

  it('adds before a block, or after the selected one', () => {
    using editor = open(text('one'))
    insertBlock(editor, field, { kind: 'heading2' }, 0)
    insertBlock(editor, field, { kind: 'bulletList' })
    expect(editor.getJSON().content?.map(({ type }) => type)).toEqual([
      'heading',
      'bulletList',
      'paragraph',
    ])
  })

  it('puts an asset into the list item, quote or cell of the caret', () => {
    const image = {
      kind: 'image',
      id: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d',
    } as const
    const inside = (content: JSONContent, type: string) => {
      using editor = open(content)
      let caret = 0
      editor.state.doc.descendants((node, pos) => {
        if (node.isText && caret === 0) caret = pos + 1
      })
      editor.commands.setTextSelection(caret)
      expect(insertBlock(editor, field, image)).toBe(true)
      const holders: (string | undefined)[] = []
      editor.state.doc.descendants((node, _pos, parent) => {
        if (node.type.name === 'asset') holders.push(parent?.type.name)
      })
      expect(holders).toEqual([type])
      expect(editor.state.doc.childCount).toBe(1)
    }
    const item = { type: 'listItem', content: [pm.p('one')] }
    inside({ type: 'bulletList', content: [item, item] }, 'listItem')
    inside({ type: 'blockquote', content: [pm.p('one')] }, 'blockquote')
    inside(table(['a', 'b']), 'tableCell')
  })

  it('puts blocks into the cell of the caret, and a table after its table', () => {
    using editor = open(table(['a', 'b']))
    editor.commands.setTextSelection(4)
    insertBlock(editor, field, { kind: 'heading2' })
    insertBlock(editor, field, { kind: 'bulletList' })
    const [cell, beside] = tablesIn(editor.state.doc)[0]!.node.child(0).children
    expect(cell!.children.map(({ type }) => type.name)).toEqual([
      'paragraph',
      'heading',
      'bulletList',
    ])
    expect(beside!.childCount).toBe(1)
    insertBlock(editor, field, small)
    expect(editor.state.doc.children.map(({ type }) => type.name)).toEqual([
      'table',
      'table',
      'paragraph',
    ])
  })

  it.each([
    { cells: 'one selected cell', head: 0, blocks: ['table'] },
    { cells: 'several', head: 1, blocks: ['table', 'heading'] },
  ])('puts a block into $cells, or after the table', ({ head, blocks }) => {
    using editor = open(table(['a', 'b']))
    const { doc, tr } = editor.state
    const { node, pos } = tablesIn(doc)[0]!
    const { map } = TableMap.get(node)
    const cellAt = (index: number) => pos + 1 + map[index]!
    editor.view.dispatch(
      tr.setSelection(CellSelection.create(doc, cellAt(0), cellAt(head))),
    )
    expect(insertBlock(editor, field, { kind: 'heading2' })).toBe(true)
    expect(editor.state.doc.children.map(({ type }) => type.name)).toEqual(
      blocks,
    )
  })

  it('offers what the field takes', () => {
    expect(insertableBlocks({ singleBlock: { tag: 'paragraph' } })).toEqual([])
    expect(insertableBlocks({ features: ['bold'], assets: null })).toEqual([
      'paragraph',
    ])
    expect(
      insertableBlocks({
        features: [],
        tables: {},
        assets: { accept: ['video'] },
      }),
    ).toEqual(['video', 'table', 'paragraph'])
    using editor = open(text(''))
    expect(insertBlock(editor, { features: 'auto' }, small)).toBe(false)
  })
})

describe('the schema', () => {
  const HTML =
    '<table><tr><td><table><tr><td>in</td></tr></table></td></tr></table>'

  it('keeps tables out of cells, lists and quotes', () => {
    using editor = open(text(''), { tables: true })
    const { nodes } = editor.schema
    for (const name of ['tableCell', 'listItem', 'blockquote']) {
      expect(nodes[name]!.contentMatch.matchType(nodes['table']!)).toBeNull()
    }
    editor.commands.setContent(HTML)
    expect(fixTables(editor.state)).toBeUndefined()
    const tables = tablesIn(editor.state.doc)
    expect(tables.length).toBeGreaterThan(0)
    expect(tables.map(({ map }) => map.problems)).toEqual(
      tables.map(() => null),
    )
  })

  it('takes a pasted table apart where tables are off', () => {
    using editor = open(text(''))
    editor.commands.setContent('<table><tr><td>text</td></tr></table>')
    expect(editor.getJSON().content?.map(({ type }) => type)).toEqual([
      'paragraph',
    ])
  })
})

describe('selectedCellsRect', () => {
  it('spans every selected cell as far as it shows', () => {
    using editor = open(table(['a', 'b'], ['c', 'd'], ['e', 'f']))
    const place = (selector: string, box: [number, number, number, number]) =>
      vi
        .spyOn(
          editor.view.dom.querySelector(selector)!,
          'getBoundingClientRect',
        )
        .mockReturnValue(new DOMRect(...box))
    place('.tableWrapper', [10, 20, 150, 120])
    place('table', [10, 20, 200, 120])
    for (const row of [1, 2, 3]) {
      place(`tr:nth-child(${row})`, [10, 40 * row - 20, 200, 40])
      place(`tr:nth-child(${row}) > :nth-child(1)`, [10, 0, 100, 40])
      place(`tr:nth-child(${row}) > :nth-child(2)`, [110, 0, 100, 40])
    }
    expect(selectedCellsRect(editor)).toBeNull()
    run(editor, {
      type: 'selectCells',
      from: { row: 1, column: 0 },
      to: { row: 2, column: 1 },
    })
    expect(selectedCellsRect(editor)).toEqual({
      x: 10,
      y: 60,
      width: 150,
      height: 80,
    })
  })
})
