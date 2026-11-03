// @vitest-environment jsdom
import { DisposableEditor } from '@rblocks/core/internal/tiptap/__fixtures__/disposable-editor.js'
import { pm } from '@rblocks/core/internal/tiptap/__fixtures__/pm-builder.js'
import {
  buildExtensions,
  resolveEnabledFeatures,
} from '@rblocks/core/tiptap/schema'
import { describe, expect, it, vi } from 'vitest'

import { PROTOCOL_VERSION } from '#protocol'

import type { FieldEditor } from './richtext-store.js'

import {
  caretReport,
  onToolStateChange,
  runTool,
  selectLink,
  type ToolField,
  toolLayout,
  toolState,
} from './tool-model.js'

const LINKED = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'See ' },
        {
          type: 'text',
          text: 'the docs',
          marks: [
            {
              type: 'link',
              attrs: { kind: 'external', href: 'https://example.com' },
            },
          ],
        },
      ],
    },
  ],
}

function createEditor(
  field: ToolField = {},
  content: object = pm.doc(pm.p('Hello world')),
) {
  return new DisposableEditor({
    element: document.createElement('div'),
    extensions: buildExtensions({
      features: resolveEnabledFeatures(field.features),
      ...(field.singleBlock ? { singleBlock: field.singleBlock } : {}),
    }),
    content,
  })
}

function fieldEditor(editor: DisposableEditor) {
  return editor as unknown as FieldEditor
}

function select(editor: DisposableEditor, from: number, to = from) {
  editor.commands.setTextSelection({ from, to })
}

describe('toolLayout', () => {
  it('offers block tools to a free field', () => {
    using editor = createEditor()
    const layout = toolLayout(fieldEditor(editor), {})
    expect(layout).toContainEqual({ kind: 'tool', tool: 'bold' })
    expect(layout).toContainEqual(expect.objectContaining({ kind: 'list' }))
  })

  it('leaves block tools out of a single block field', () => {
    const field = { singleBlock: { tag: 'heading' } } as const
    using editor = createEditor(field, pm.doc(pm.h(2, 'Title')))
    const layout = toolLayout(fieldEditor(editor), field)
    expect(layout).toContainEqual({ kind: 'tool', tool: 'bold' })
    expect(layout).not.toContainEqual(expect.objectContaining({ kind: 'list' }))
  })
})

const caret = caretReport(PROTOCOL_VERSION)

describe('caretReport', () => {
  it('tells a caret from a range and whether the field has the focus', () => {
    using editor = createEditor()
    select(editor, 3)
    expect(caret(fieldEditor(editor))).toEqual({ empty: true, focused: false })
    vi.spyOn(editor, 'isFocused', 'get').mockReturnValue(true)
    select(editor, 1, 6)
    expect(caret(fieldEditor(editor))).toEqual({ empty: false, focused: true })
  })

  it('reports nothing to a peer before protocol 1.1', () => {
    using editor = createEditor()
    const layout = toolLayout(fieldEditor(editor), {})
    const older = caretReport({ major: 1, minor: 0 })
    expect(older(fieldEditor(editor))).toEqual({})
    expect(toolState(fieldEditor(editor), layout, older)).not.toHaveProperty(
      'empty',
    )
  })
})

describe('runTool', () => {
  it('formats the selection, which the tool state then shows', () => {
    using editor = createEditor()
    const layout = toolLayout(fieldEditor(editor), {})
    select(editor, 1, 6)
    expect(toolState(fieldEditor(editor), layout, caret).tools.bold).toEqual({
      active: false,
      enabled: true,
    })
    expect(runTool(fieldEditor(editor), { type: 'mark', mark: 'bold' })).toBe(
      true,
    )
    expect(
      toolState(fieldEditor(editor), layout, caret).tools.bold?.active,
    ).toBe(true)
  })

  it('runs nothing on a destroyed editor', () => {
    const editor = createEditor()
    editor.destroy()
    expect(runTool(fieldEditor(editor), { type: 'undo' })).toBe(false)
  })
})

describe('selectLink', () => {
  it('grows a caret to the link around it', () => {
    using editor = createEditor({}, LINKED)
    select(editor, 7)
    selectLink(fieldEditor(editor))
    const { from, to } = editor.state.selection
    expect(editor.state.doc.textBetween(from, to)).toBe('the docs')
  })

  it('keeps a range as it is', () => {
    using editor = createEditor({}, LINKED)
    select(editor, 1, 3)
    selectLink(fieldEditor(editor))
    expect(editor.state.selection).toMatchObject({ from: 1, to: 3 })
  })
})

describe('onToolStateChange', () => {
  it('reports transactions until stopped', () => {
    using editor = createEditor()
    const report = vi.fn()
    const stop = onToolStateChange(fieldEditor(editor), report)
    select(editor, 2)
    expect(report).toHaveBeenCalledTimes(1)
    stop()
    select(editor, 3)
    expect(report).toHaveBeenCalledTimes(1)
  })
})
