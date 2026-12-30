import type { EditorView } from '@tiptap/pm/view'

import { getSchema } from '@tiptap/core'
import { EditorState, TextSelection } from '@tiptap/pm/state'
import { describe, expect, it, vi } from 'vitest'

import type { ProseMirrorJSON } from '#schema'

import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import { buildExtensions } from '#tiptap/extensions'

import {
  type SlashKeyHandler,
  createSlashTrigger,
  findSlashRange,
  isSlashActive,
} from './slash-trigger.js'

const schema = getSchema(buildExtensions())

const codeBlock = (text: string) => ({
  type: 'codeBlock',
  content: [{ type: 'text', text }],
})

function stateFor(doc: ProseMirrorJSON, anchor: number, head = anchor) {
  const docNode = schema.nodeFromJSON(doc)
  return EditorState.create({
    doc: docNode,
    selection: TextSelection.create(docNode, anchor, head),
  })
}

describe('findSlashRange', () => {
  it('matches a slash on an empty line', () => {
    expect(findSlashRange(stateFor(pm.doc(pm.p('/')), 2))).toEqual({
      from: 1,
      to: 2,
      query: '',
    })
  })

  it('captures the query after the slash', () => {
    expect(findSlashRange(stateFor(pm.doc(pm.p('/img')), 5))).toEqual({
      from: 1,
      to: 5,
      query: 'img',
    })
  })

  it('matches after whitespace mid-line', () => {
    expect(findSlashRange(stateFor(pm.doc(pm.p('hello /im')), 10))).toEqual({
      from: 7,
      to: 10,
      query: 'im',
    })
  })

  it('matches in a later paragraph', () => {
    expect(
      findSlashRange(stateFor(pm.doc(pm.p('text'), pm.p('/q')), 9)),
    ).toEqual({ from: 7, to: 9, query: 'q' })
  })

  it('does not match mid-word', () => {
    expect(findSlashRange(stateFor(pm.doc(pm.p('a/b')), 4))).toBeNull()
  })

  it('ends the session at a space', () => {
    expect(findSlashRange(stateFor(pm.doc(pm.p('/img x')), 7))).toBeNull()
  })

  it('does not match inside code blocks', () => {
    expect(findSlashRange(stateFor(pm.doc(codeBlock('/x')), 3))).toBeNull()
  })

  it('does not match with a non-collapsed selection', () => {
    expect(findSlashRange(stateFor(pm.doc(pm.p('/img')), 1, 5))).toBeNull()
  })
})

describe('createSlashTrigger', () => {
  const MENU_KEY = 'test-menu'

  function openedWith(
    text: string,
    getHandler: () => SlashKeyHandler | null = () => null,
  ) {
    const trigger = createSlashTrigger({ menuKey: MENU_KEY, getHandler })
    const doc = schema.nodeFromJSON(pm.doc(pm.p(text)))
    const state = EditorState.create({
      doc,
      selection: TextSelection.atEnd(doc),
      plugins: [trigger.plugin],
    })
    return { trigger, state }
  }

  function typed(text: string, getHandler?: () => SlashKeyHandler | null) {
    const { trigger, state } = openedWith('', getHandler)
    return { trigger, state: state.apply(state.tr.insertText(text)) }
  }

  function keyDownOn(
    trigger: ReturnType<typeof createSlashTrigger>,
    state: EditorState,
    event: Event,
    editable = true,
  ) {
    const view = { editable, state } as unknown as EditorView
    return trigger.plugin.props.handleKeyDown!.call(
      trigger.plugin,
      view,
      event as KeyboardEvent,
    )
  }

  it('opens with a typed slash', () => {
    const { trigger, state } = typed('/')
    const pluginState = trigger.key.getState(state)
    expect(pluginState?.range).toEqual({ from: 1, to: 2, query: '' })
    expect(isSlashActive(pluginState)).toBe(true)
  })

  it('leaves a slash from before the menu alone', () => {
    const { trigger, state } = openedWith('/')
    expect(isSlashActive(trigger.key.getState(state))).toBe(false)
  })

  it('dismisses on the menu hide meta and stays dismissed while typing', () => {
    const { trigger, state } = typed('/')

    const dismissed = state.apply(state.tr.setMeta(MENU_KEY, 'hide'))
    expect(isSlashActive(trigger.key.getState(dismissed))).toBe(false)
    expect(trigger.key.getState(dismissed)?.range).not.toBeNull()

    let tr = dismissed.tr.insertText('a', 2, 2)
    tr = tr.setSelection(TextSelection.create(tr.doc, 3))
    const longer = dismissed.apply(tr)
    expect(trigger.key.getState(longer)?.range?.query).toBe('a')
    expect(isSlashActive(trigger.key.getState(longer))).toBe(false)
  })

  it('clears the dismissal when the slash range disappears', () => {
    const { trigger, state } = typed('/')
    const dismissed = state.apply(state.tr.setMeta(MENU_KEY, 'hide'))

    let tr = dismissed.tr.delete(1, 2)
    tr = tr.setSelection(TextSelection.create(tr.doc, 1))
    const emptied = dismissed.apply(tr)
    expect(trigger.key.getState(emptied)).toEqual({
      range: null,
      dismissedFrom: null,
    })

    let retype = emptied.tr.insertText('/', 1, 1)
    retype = retype.setSelection(TextSelection.create(retype.doc, 2))
    const reopened = emptied.apply(retype)
    expect(isSlashActive(trigger.key.getState(reopened))).toBe(true)
  })

  it('forwards real key events to the handler while active', () => {
    const handler = vi.fn<SlashKeyHandler>(() => true)
    const { trigger, state } = typed('/img', () => handler)

    expect(
      keyDownOn(trigger, state, new KeyboardEvent('keydown', { key: 'Enter' })),
    ).toBe(true)
    expect(handler).toHaveBeenCalledWith(expect.any(KeyboardEvent), {
      from: 1,
      to: 5,
      query: 'img',
    })
  })

  it('ignores ProseMirror-synthesized plain events', () => {
    const handler = vi.fn<SlashKeyHandler>(() => true)
    const { trigger, state } = typed('/', () => handler)

    const synthetic = document.createEvent('Event')
    synthetic.initEvent('keydown', true, true)
    expect(keyDownOn(trigger, state, synthetic)).toBe(false)
    expect(handler).not.toHaveBeenCalled()
  })

  it('does not forward keys when inactive, dismissed or read-only', () => {
    const handler = vi.fn<SlashKeyHandler>(() => true)
    const event = new KeyboardEvent('keydown', { key: 'ArrowDown' })

    const inactive = typed('text', () => handler)
    expect(keyDownOn(inactive.trigger, inactive.state, event)).toBe(false)

    const active = typed('/', () => handler)
    const dismissed = active.state.apply(
      active.state.tr.setMeta(MENU_KEY, 'hide'),
    )
    expect(keyDownOn(active.trigger, dismissed, event)).toBe(false)
    expect(keyDownOn(active.trigger, active.state, event, false)).toBe(false)
    expect(handler).not.toHaveBeenCalled()
  })

  it('stops propagation for consumed Escape presses', () => {
    const { trigger, state } = typed('/', () => () => true)
    const event = new KeyboardEvent('keydown', { key: 'Escape' })
    const stop = vi.spyOn(event, 'stopPropagation')

    expect(keyDownOn(trigger, state, event)).toBe(true)
    expect(stop).toHaveBeenCalled()
  })
})
