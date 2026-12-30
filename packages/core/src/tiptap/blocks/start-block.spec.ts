import type { JSONContent } from '@tiptap/core'

import { describe, expect, it } from 'vitest'

import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import { buildExtensions } from '#tiptap/extensions'

import { startBlock, type TextKind } from './index.js'

const FIELD = { tables: {} }

function editorWith(content: JSONContent, caret: number) {
  const editor = new DisposableEditor({
    extensions: buildExtensions({ tables: true }),
    content,
  })
  editor.commands.setTextSelection(caret)
  return editor
}

function outline(node: JSONContent): string {
  const { level } = node.attrs ?? {}
  const name = `${node.type}${level ?? ''}`
  const inside = (node.content ?? []).map(outline).join(' ')
  return node.text ?? (inside ? `${name}(${inside})` : name)
}

const item = (...content: Parameters<typeof pm.doc>) => ({
  type: 'listItem',
  content,
})

const list = (...texts: string[]) => ({
  type: 'bulletList',
  content: texts.map((text) => item(pm.p(text))),
})

describe('startBlock', () => {
  it.each<[TextKind, string]>([
    ['paragraph', 'doc(paragraph(Alpha) paragraph)'],
    ['heading2', 'doc(paragraph(Alpha) heading2)'],
    ['bulletList', 'doc(paragraph(Alpha) bulletList(listItem(paragraph)))'],
    ['blockquote', 'doc(paragraph(Alpha) blockquote(paragraph))'],
    ['codeBlock', 'doc(paragraph(Alpha) codeBlock)'],
  ])('turns the empty line into %s', (kind, expected) => {
    using editor = editorWith(pm.doc(pm.p('Alpha'), pm.p('')), 8)
    expect(startBlock(editor, FIELD, kind)).toBe(true)
    expect(outline(editor.getJSON())).toBe(expected)
  })

  it('adds the block after a line with text', () => {
    using editor = editorWith(pm.doc(pm.p('Alpha'), pm.p('Omega')), 3)
    startBlock(editor, FIELD, 'heading1')
    editor.commands.insertContent('New')
    expect(outline(editor.getJSON())).toBe(
      'doc(paragraph(Alpha) heading1(New) paragraph(Omega))',
    )
  })

  it('keeps a list for a list, and leaves it for text', () => {
    const content = pm.doc(list('One', ''))
    using same = editorWith(content, 10)
    expect(startBlock(same, FIELD, 'bulletList')).toBe(true)
    expect(same.getJSON().content).toHaveLength(1)

    using left = editorWith(content, 10)
    startBlock(left, FIELD, 'paragraph')
    expect(outline(left.getJSON())).toBe(
      'doc(bulletList(listItem(paragraph(One))) paragraph)',
    )
  })

  it('goes by the innermost list', () => {
    const numbered = { type: 'orderedList', content: [item(pm.p(''))] }
    const nested = {
      type: 'bulletList',
      content: [item(pm.p('One'), numbered)],
    }
    using turned = editorWith(pm.doc(nested), 10)
    startBlock(turned, FIELD, 'bulletList')
    expect(outline(turned.getJSON())).toBe(
      'doc(bulletList(listItem(paragraph(One) bulletList(listItem(paragraph)))))',
    )

    using left = editorWith(pm.doc(nested), 10)
    startBlock(left, FIELD, 'paragraph')
    expect(outline(left.getJSON())).toBe(
      'doc(bulletList(listItem(paragraph(One))) paragraph)',
    )
  })

  it('starts inside a table cell', () => {
    using editor = editorWith(pm.doc(pm.p('')), 1)
    editor.commands.insertTable({ rows: 1, cols: 1, withHeaderRow: false })
    startBlock(editor, FIELD, 'orderedList')
    expect(outline(editor.getJSON())).toContain(
      'tableCell(orderedList(listItem(paragraph)))',
    )
  })
})
