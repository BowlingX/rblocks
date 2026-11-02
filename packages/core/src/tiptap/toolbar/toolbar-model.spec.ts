import type { Content } from '@tiptap/core'

import { TextSelection } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'

import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import {
  type BuildExtensionsOptions,
  buildExtensions,
  resolveEnabledFeatures,
} from '#tiptap/extensions'

import { getRichtextCapabilities } from './capabilities/resolve.js'
import {
  alignState,
  historyState,
  linkState,
  listState,
  markState,
  nodeState,
  runToolbarCommand,
  tagState,
  tagValues,
  toolbarState,
} from './toolbar-model.js'

const BULLETS = {
  type: 'bulletList',
  content: [{ type: 'listItem', content: [pm.p('item')] }],
}

function createEditor(
  content: Content = pm.doc(pm.p('Hello world')),
  options: BuildExtensionsOptions = {},
) {
  return new DisposableEditor({
    element: document.createElement('div'),
    extensions: buildExtensions(options),
    content,
  })
}

function select(editor: DisposableEditor, from: number, to = from) {
  editor.view.dispatch(
    editor.state.tr.setSelection(
      TextSelection.create(editor.state.doc, from, to),
    ),
  )
}

describe('without a live editor', () => {
  it('reports every tool inactive and disabled', () => {
    expect(markState(null, 'bold')).toEqual({ active: false, enabled: false })
    expect(nodeState(null, 'blockquote')).toEqual({
      active: false,
      enabled: false,
    })
    expect(linkState(null)).toEqual({ active: false, enabled: false })
    expect(listState(null, ['bulletList']).bulletList.enabled).toBe(false)
    expect(historyState(null)).toEqual({ canUndo: false, canRedo: false })
    expect(tagState(null)).toBe('paragraph')
  })

  it('shows left alignment as the resting state', () => {
    expect(alignState(null).alignLeft).toEqual({
      active: true,
      enabled: false,
    })
  })

  it('treats a destroyed editor like none and runs nothing', () => {
    const editor = createEditor()
    editor.destroy()
    expect(markState(editor, 'bold')).toEqual({ active: false, enabled: false })
    expect(runToolbarCommand(editor, { type: 'mark', mark: 'bold' })).toBe(
      false,
    )
  })
})

describe('marks', () => {
  it('toggles a mark on the selection and reports it active', () => {
    using editor = createEditor()
    select(editor, 1, 6)
    expect(markState(editor, 'bold')).toEqual({ active: false, enabled: true })

    expect(runToolbarCommand(editor, { type: 'mark', mark: 'bold' })).toBe(true)

    expect(markState(editor, 'bold').active).toBe(true)
    expect(editor.getHTML()).toContain('<strong>Hello</strong>')
  })
})

describe('block nodes', () => {
  it('wraps the selection in a blockquote', () => {
    using editor = createEditor()
    select(editor, 2)
    runToolbarCommand(editor, { type: 'node', node: 'blockquote' })
    expect(nodeState(editor, 'blockquote')).toEqual({
      active: true,
      enabled: true,
    })
  })
})

describe('links', () => {
  it('is disabled on a collapsed selection outside a link', () => {
    using editor = createEditor()
    select(editor, 2)
    expect(linkState(editor)).toEqual({ active: false, enabled: false })
  })

  it('sets and removes a link on the selection', () => {
    using editor = createEditor()
    select(editor, 1, 6)
    expect(linkState(editor).enabled).toBe(true)

    runToolbarCommand(editor, {
      type: 'link',
      value: { kind: 'external', href: 'https://example.com', target: '_self' },
    })
    select(editor, 3)
    expect(linkState(editor)).toEqual({ active: true, enabled: true })

    runToolbarCommand(editor, { type: 'unlink' })
    expect(linkState(editor).active).toBe(false)
  })
})

describe('lists', () => {
  it('toggles a bullet list and lifts out of the active list on null', () => {
    using editor = createEditor()
    select(editor, 2)
    runToolbarCommand(editor, { type: 'list', list: 'bulletList' })
    expect(listState(editor, ['bulletList', 'orderedList'])).toEqual({
      bulletList: { active: true, enabled: true },
      orderedList: { active: false, enabled: true },
    })

    runToolbarCommand(editor, { type: 'list', list: null })
    expect(
      listState(editor, ['bulletList', 'orderedList']).bulletList.active,
    ).toBe(false)
  })

  it('runs nothing for null outside a list', () => {
    using editor = createEditor()
    expect(runToolbarCommand(editor, { type: 'list', list: null })).toBe(false)
  })

  it('keeps a list missing from the items disabled, as its command is unregistered', () => {
    using editor = createEditor(pm.doc(BULLETS), {
      features: { ...resolveEnabledFeatures(), orderedList: false },
    })
    select(editor, 3)
    expect(listState(editor, ['bulletList'])).toEqual({
      bulletList: { active: true, enabled: true },
      orderedList: { active: false, enabled: false },
    })
  })
})

describe('alignment', () => {
  it('sets an alignment and reports only that one active', () => {
    using editor = createEditor()
    select(editor, 2)
    expect(alignState(editor).alignLeft.active).toBe(true)

    runToolbarCommand(editor, { type: 'align', align: 'alignCenter' })

    const state = alignState(editor)
    expect(state.alignCenter).toEqual({ active: true, enabled: true })
    expect(state.alignLeft.active).toBe(false)
  })
})

describe('tags', () => {
  it('turns a paragraph into a heading and back', () => {
    using editor = createEditor()
    select(editor, 2)
    runToolbarCommand(editor, { type: 'tag', tag: 'h2' })
    expect(tagState(editor)).toBe('h2')

    runToolbarCommand(editor, { type: 'tag', tag: 'paragraph' })
    expect(tagState(editor)).toBe('paragraph')
  })

  it('leaves the paragraph out of a heading-only field', () => {
    expect(tagValues(null)).toEqual([
      'paragraph',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
    ])
    expect(tagValues({ tag: 'heading' })).not.toContain('paragraph')
  })
})

describe('history', () => {
  it('reports nothing to undo without a history extension', () => {
    using editor = createEditor()
    expect(historyState(editor)).toEqual({ canUndo: false, canRedo: false })
    expect(runToolbarCommand(editor, { type: 'undo' })).toBe(false)
  })

  it('undoes and redoes an edit', () => {
    using editor = createEditor(pm.doc(pm.p('Hello')), { undoRedo: {} })
    editor.commands.insertContentAt(6, ' world')
    expect(historyState(editor)).toEqual({ canUndo: true, canRedo: false })

    runToolbarCommand(editor, { type: 'undo' })
    expect(editor.getText()).toBe('Hello')
    expect(historyState(editor).canRedo).toBe(true)

    runToolbarCommand(editor, { type: 'redo' })
    expect(editor.getText()).toBe('Hello world')
  })
})

describe('toolbarState', () => {
  it('reports every resolved tool, the tag and the history', () => {
    using editor = createEditor()
    select(editor, 1, 6)
    runToolbarCommand(editor, { type: 'mark', mark: 'italic' })
    const entries = getRichtextCapabilities(editor, {})

    const state = toolbarState(editor, entries)

    expect(state.tag).toBe('paragraph')
    expect(state.tools.italic).toEqual({ active: true, enabled: true })
    expect(state.tools.alignLeft?.active).toBe(true)
    expect(state.tools.bulletList?.enabled).toBe(true)
    expect(state.tools.link?.enabled).toBe(true)
    expect(state.history).toEqual({ canUndo: false, canRedo: false })
  })

  it('leaves out what the entries do not show', () => {
    using editor = createEditor()
    const state = toolbarState(editor, ['bold', ['alignLeft']])
    expect(Object.keys(state.tools)).toEqual(['bold', 'alignLeft'])
    expect(state.tag).toBeNull()
  })
})
