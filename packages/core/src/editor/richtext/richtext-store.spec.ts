import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createRichTextEditingStore,
  type RichTextEditingStoreApi,
  type RichTextHoverState,
} from './richtext-store.js'

function makeHover(overrides: Partial<RichTextHoverState> = {}) {
  return {
    iframeId: 'iframe-1',
    nodeId: 'node-1',
    fieldPath: 'fields.body',
    rect: { top: 10, left: 20, width: 100, height: 50 },
    ...overrides,
  }
}

let store: RichTextEditingStoreApi

function subscribeListener() {
  const listener = vi.fn()
  store.subscribe(listener)
  return listener
}

beforeEach(() => {
  store = createRichTextEditingStore()
})

describe('setRichTextHovered', () => {
  it('skips equal-valued hover writes and keeps the state identity', () => {
    const listener = subscribeListener()
    store.getState().setRichTextHovered(makeHover())
    expect(listener).toHaveBeenCalledTimes(1)
    const first = store.getState().hoveredRichText
    store.getState().setRichTextHovered(makeHover())
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.getState().hoveredRichText).toBe(first)
  })

  it('resets to the initial hover state once and skips a second null', () => {
    store.getState().setRichTextHovered(makeHover())
    const listener = subscribeListener()
    store.getState().setRichTextHovered(null)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.getState().hoveredRichText).toEqual({
      iframeId: null,
      nodeId: null,
      fieldPath: null,
      rect: null,
    })
    store.getState().setRichTextHovered(null)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('reuses the rect object when only the fieldPath changes', () => {
    const listener = subscribeListener()
    const first = makeHover()
    store.getState().setRichTextHovered(first)
    store
      .getState()
      .setRichTextHovered(makeHover({ fieldPath: 'fields.other' }))
    expect(listener).toHaveBeenCalledTimes(2)
    const next = store.getState().hoveredRichText
    expect(next.fieldPath).toBe('fields.other')
    expect(next.rect).toBe(first.rect)
  })
})
