import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  type RichTextHoverState,
  useRichTextEditingStore,
} from './richtext-store.js'

function makeHover(
  overrides: Partial<RichTextHoverState> = {},
): RichTextHoverState {
  return {
    iframeId: 'iframe-1',
    nodeId: 'node-1',
    fieldPath: 'fields.body',
    rect: { top: 10, left: 20, width: 100, height: 50 },
    ...overrides,
  }
}

let unsubscribe: (() => void) | null = null

function subscribeListener() {
  const listener = vi.fn()
  unsubscribe = useRichTextEditingStore.subscribe(listener)
  return listener
}

beforeEach(() => {
  useRichTextEditingStore.getState().stopEditing()
})

afterEach(() => {
  unsubscribe?.()
  unsubscribe = null
})

describe('setRichTextHovered', () => {
  it('skips equal-valued hover writes and keeps the state identity', () => {
    const listener = subscribeListener()
    useRichTextEditingStore.getState().setRichTextHovered(makeHover())
    expect(listener).toHaveBeenCalledTimes(1)
    const first = useRichTextEditingStore.getState().hoveredRichText
    useRichTextEditingStore.getState().setRichTextHovered(makeHover())
    expect(listener).toHaveBeenCalledTimes(1)
    expect(useRichTextEditingStore.getState().hoveredRichText).toBe(first)
  })

  it('resets to the initial hover state once and skips a second null', () => {
    useRichTextEditingStore.getState().setRichTextHovered(makeHover())
    const listener = subscribeListener()
    useRichTextEditingStore.getState().setRichTextHovered(null)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(useRichTextEditingStore.getState().hoveredRichText).toEqual({
      iframeId: null,
      nodeId: null,
      fieldPath: null,
      rect: null,
    })
    useRichTextEditingStore.getState().setRichTextHovered(null)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('reuses the rect object when only the fieldPath changes', () => {
    const listener = subscribeListener()
    const first = makeHover()
    useRichTextEditingStore.getState().setRichTextHovered(first)
    useRichTextEditingStore
      .getState()
      .setRichTextHovered(makeHover({ fieldPath: 'fields.other' }))
    expect(listener).toHaveBeenCalledTimes(2)
    const next = useRichTextEditingStore.getState().hoveredRichText
    expect(next.fieldPath).toBe('fields.other')
    expect(next.rect).toBe(first.rect)
  })
})
