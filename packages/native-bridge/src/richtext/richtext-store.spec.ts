import { describe, expect, it } from 'vitest'

import type {
  FieldAssets,
  FieldEditor,
  RichtextTarget,
} from './richtext-store.js'

import {
  activate,
  activeField,
  attachEditor,
  claimPoint,
  createRichtextStore,
  deactivate,
  setHovered,
} from './richtext-store.js'

const BODY: RichtextTarget = {
  frameId: 'page-1',
  nodeId: 'quote',
  fieldPath: 'body',
  initialSelection: 'end',
}

const EDITOR = {} as FieldEditor

const ASSETS: FieldAssets = {
  announced: {
    blocks: ['image'],
    accept: ['image'],
    imageEdit: true,
    caption: false,
    overrideKeys: [],
  },
  edit: { caption: false },
}

describe('richtext store', () => {
  it('hands over the editor of the target only', () => {
    const store = createRichtextStore()
    attachEditor(store, BODY, EDITOR)
    expect(store.getState().editor).toBeNull()
    activate(store, BODY)
    expect(activeField(store)).toBeNull()
    const release = attachEditor(store, BODY, EDITOR, ASSETS)
    expect(activeField(store)).toEqual({
      target: BODY,
      editor: EDITOR,
      assets: ASSETS,
    })
    release()
    expect(activeField(store)).toBeNull()
    expect(store.getState().assets).toBeNull()
  })

  it('keeps a newer editor on a stale release', () => {
    const store = createRichtextStore(BODY)
    const release = attachEditor(store, BODY, EDITOR)
    const next = {} as FieldEditor
    attachEditor(store, BODY, next)
    release()
    expect(store.getState().editor).toBe(next)
  })

  it('drops the hover when a field activates', () => {
    const store = createRichtextStore()
    setHovered(store, BODY)
    const hovered = store.getState().hovered
    setHovered(store, { ...BODY })
    expect(store.getState().hovered).toBe(hovered)
    activate(store, BODY)
    expect(store.getState().hovered).toBeNull()
  })

  it('claims points inside the edited field and ends editing outside it', () => {
    const store = createRichtextStore()
    expect(claimPoint(store, { x: 0, y: 0 })).toBe(false)
    activate(store, BODY)
    store.setState({ fieldRect: { x: 10, y: 10, width: 100, height: 20 } })
    expect(claimPoint(store, { x: 50, y: 20 })).toBe(true)
    expect(claimPoint(store, { x: 50, y: 40 })).toBe(false)
    expect(store.getState()).toMatchObject({ target: null, fieldRect: null })
  })

  it('leaves an idle store alone on deactivate', () => {
    const store = createRichtextStore()
    const state = store.getState()
    deactivate(store)
    expect(store.getState()).toBe(state)
  })
})
