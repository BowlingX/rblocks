import type { Content } from '@tiptap/core'

import { TextSelection } from '@tiptap/pm/state'
import { describe, expect, it } from 'vitest'

import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import {
  type BuildExtensionsOptions,
  buildExtensions,
  LINK_EDIT_META,
  resolveEnabledFeatures,
} from '#tiptap/extensions'

import {
  isLinkEditRequest,
  runToolbarCommand,
  toolbarCommandSchema,
} from './toolbar-command.js'
import { toolbarLayout } from './toolbar-layout.js'
import {
  alignState,
  atomState,
  historyState,
  listState,
  tagState,
  toolbarState,
} from './toolbar-state.js'
import { tagValues } from './tools.js'

const BULLETS = {
  type: 'bulletList',
  content: [{ type: 'listItem', content: [pm.p('item')] }],
}

const EXTERNAL_LINK = {
  kind: 'external',
  href: 'https://example.com',
  target: '_self',
  query: null,
  anchor: null,
} as const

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
    const off = { active: false, enabled: false }
    expect(atomState(null, 'bold')).toEqual(off)
    expect(atomState(null, 'blockquote')).toEqual(off)
    expect(atomState(null, 'link')).toEqual({ ...off, value: null })
    expect(listState(null).bulletList).toEqual(off)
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
    expect(atomState(editor, 'bold')).toEqual({ active: false, enabled: false })
    expect(runToolbarCommand(editor, { type: 'mark', mark: 'bold' })).toBe(
      false,
    )
  })
})

describe('marks', () => {
  it('toggles a mark on the selection and reports it active', () => {
    using editor = createEditor()
    select(editor, 1, 6)
    expect(atomState(editor, 'bold')).toEqual({ active: false, enabled: true })

    expect(runToolbarCommand(editor, { type: 'mark', mark: 'bold' })).toBe(true)

    expect(atomState(editor, 'bold').active).toBe(true)
    expect(editor.getHTML()).toContain('<strong>Hello</strong>')
  })
})

describe('block nodes', () => {
  it('wraps the selection in a blockquote', () => {
    using editor = createEditor()
    select(editor, 2)
    runToolbarCommand(editor, { type: 'node', node: 'blockquote' })
    expect(atomState(editor, 'blockquote')).toEqual({
      active: true,
      enabled: true,
    })
  })

  it('stays disabled and runs nothing when its feature is off', () => {
    using editor = createEditor(pm.doc(pm.p('Hello')), {
      features: { ...resolveEnabledFeatures(), blockquote: false },
    })
    select(editor, 2)
    expect(atomState(editor, 'blockquote').enabled).toBe(false)
    expect(
      runToolbarCommand(editor, { type: 'node', node: 'blockquote' }),
    ).toBe(false)
  })
})

describe('links', () => {
  it('is disabled on a collapsed selection outside a link', () => {
    using editor = createEditor()
    select(editor, 2)
    expect(atomState(editor, 'link')).toEqual({
      active: false,
      enabled: false,
      value: null,
    })
  })

  it('sets and removes a link on the selection', () => {
    using editor = createEditor()
    select(editor, 1, 6)
    expect(atomState(editor, 'link').enabled).toBe(true)

    runToolbarCommand(editor, { type: 'link', value: EXTERNAL_LINK })
    select(editor, 3)
    expect(atomState(editor, 'link')).toEqual({
      active: true,
      enabled: true,
      value: EXTERNAL_LINK,
    })

    runToolbarCommand(editor, { type: 'unlink' })
    expect(atomState(editor, 'link')).toMatchObject({
      active: false,
      value: null,
    })
  })

  it('reads a document link back as the value it was set with', () => {
    using editor = createEditor()
    select(editor, 1, 6)
    const value = {
      kind: 'document',
      document: { $link: true, id: crypto.randomUUID(), slugPath: 'a/b' },
      target: '_blank',
      query: 'x=1',
      anchor: 'top',
    } as const

    runToolbarCommand(editor, { type: 'link', value })
    select(editor, 3)

    expect(atomState(editor, 'link').value).toEqual(value)
  })

  it('recognises the transaction a link click flags', () => {
    using editor = createEditor()
    expect(isLinkEditRequest(editor.state.tr)).toBe(false)
    expect(
      isLinkEditRequest(editor.state.tr.setMeta(LINK_EDIT_META, true)),
    ).toBe(true)
  })
})

describe('lists', () => {
  it('toggles a bullet list and lifts out of the active list on null', () => {
    using editor = createEditor()
    select(editor, 2)
    runToolbarCommand(editor, { type: 'list', list: 'bulletList' })
    expect(listState(editor)).toEqual({
      bulletList: { active: true, enabled: true },
      orderedList: { active: false, enabled: true },
    })

    runToolbarCommand(editor, { type: 'list', list: null })
    expect(listState(editor).bulletList.active).toBe(false)
  })

  it('runs nothing for null outside a list', () => {
    using editor = createEditor()
    expect(runToolbarCommand(editor, { type: 'list', list: null })).toBe(false)
  })

  it('keeps a list whose feature is off disabled, as its command is unregistered', () => {
    using editor = createEditor(pm.doc(BULLETS), {
      features: { ...resolveEnabledFeatures(), orderedList: false },
    })
    select(editor, 3)
    expect(listState(editor)).toEqual({
      bulletList: { active: true, enabled: true },
      orderedList: { active: false, enabled: false },
    })
    expect(
      runToolbarCommand(editor, { type: 'list', list: 'orderedList' }),
    ).toBe(false)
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

describe('toolbarLayout', () => {
  it('lays out a full field with its tags, groups and separators', () => {
    expect(toolbarLayout(null, {})).toEqual([
      { kind: 'tags', values: tagValues(null) },
      { kind: 'tool', tool: 'bold' },
      { kind: 'tool', tool: 'italic' },
      { kind: 'tool', tool: 'strike' },
      { kind: 'tool', tool: 'code' },
      { kind: 'tool', tool: 'highlight' },
      { kind: 'tool', tool: 'link' },
      { kind: 'separator' },
      {
        kind: 'align',
        items: ['alignLeft', 'alignCenter', 'alignRight', 'alignJustify'],
      },
      { kind: 'separator' },
      { kind: 'list', items: ['bulletList', 'orderedList'] },
      { kind: 'separator' },
      { kind: 'tool', tool: 'blockquote' },
      { kind: 'tool', tool: 'codeBlock' },
    ])
  })

  it('offers only headings in a heading field and no lists', () => {
    const layout = toolbarLayout(null, { singleBlock: { tag: 'heading' } })
    expect(layout[0]).toEqual({
      kind: 'tags',
      values: tagValues({ tag: 'heading' }),
    })
    expect(layout.some((entry) => entry.kind === 'list')).toBe(false)
  })

  it('keeps a single separator between a group and an explicit one', () => {
    expect(
      toolbarLayout(null, {
        features: ['bold', 'separator', ['bulletList'], 'italic'],
      }),
    ).toEqual([
      { kind: 'tool', tool: 'bold' },
      { kind: 'separator' },
      { kind: 'list', items: ['bulletList'] },
      { kind: 'separator' },
      { kind: 'tool', tool: 'italic' },
    ])
  })

  it('is plain data that survives JSON', () => {
    const layout = toolbarLayout(null, {})
    const json = JSON.stringify(layout)
    expect(JSON.parse(json)).toEqual(layout)
  })
})

describe('toolbarState', () => {
  it('reports every tool of the layout, the tag and the history', () => {
    using editor = createEditor()
    select(editor, 1, 6)
    runToolbarCommand(editor, { type: 'mark', mark: 'italic' })

    const state = toolbarState(editor, toolbarLayout(editor, {}))

    expect(state.tag).toBe('paragraph')
    expect(state.tools.italic).toEqual({ active: true, enabled: true })
    expect(state.tools.alignLeft?.active).toBe(true)
    expect(state.tools.bulletList?.enabled).toBe(true)
    expect(state.tools.link).toEqual({
      active: false,
      enabled: true,
      value: null,
    })
    expect(state.history).toEqual({ canUndo: false, canRedo: false })
  })

  it('leaves out what the layout does not show', () => {
    using editor = createEditor()
    const state = toolbarState(editor, [
      { kind: 'tool', tool: 'bold' },
      { kind: 'tool', tool: 'editImage' },
      { kind: 'align', items: ['alignLeft'] },
    ])
    expect(Object.keys(state.tools)).toEqual(['bold', 'alignLeft'])
    expect(state.tag).toBeNull()
  })
})

describe('toolbarCommandSchema', () => {
  it('accepts every command the toolbar runs', () => {
    for (const command of [
      { type: 'mark', mark: 'bold' },
      { type: 'node', node: 'codeBlock' },
      { type: 'list', list: null },
      { type: 'align', align: 'alignRight' },
      { type: 'tag', tag: 'h3' },
      { type: 'link', value: EXTERNAL_LINK },
      { type: 'unlink' },
      { type: 'undo' },
    ]) {
      expect(toolbarCommandSchema.parse(command)).toEqual(command)
    }
  })

  it('rejects a link toggled as a plain mark and an unsafe link target', () => {
    expect(
      toolbarCommandSchema.safeParse({ type: 'mark', mark: 'link' }).success,
    ).toBe(false)
    expect(
      toolbarCommandSchema.safeParse({
        type: 'link',
        value: { ...EXTERNAL_LINK, href: 'javascript:alert(1)' },
      }).success,
    ).toBe(false)
  })
})
