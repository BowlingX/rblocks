import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import { testDocumentTypes, testRegistry } from '#cms/__tests__/fixtures.js'
import { deepObserverCount } from '#yjs/__tests__/observers.js'

import { useOwnedPageDocument } from './use-owned-page-document.js'

const config = {
  schemaRegistry: testRegistry,
  documentTypeRegistry: testDocumentTypes,
}

function nextFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  })
}

describe('useOwnedPageDocument', () => {
  it('destroys the outgoing document after a switch and keeps the current one', async () => {
    const ydoc = new Y.Doc()
    const { result, rerender } = renderHook(
      ({ documentId }) => useOwnedPageDocument(ydoc, documentId, config),
      { initialProps: { documentId: 'a' } },
    )
    const first = result.current!
    const observer = vi.fn()
    first.tree.observe(observer)

    rerender({ documentId: 'b' })
    const second = result.current!
    expect(second).not.toBe(first)
    await nextFrame()

    second.addNode('root', 'text', { content: 'x' })
    expect(observer).not.toHaveBeenCalled()
    expect(first.undoManager.undoStack).toHaveLength(0)
    expect(second.undoManager.undoStack).toHaveLength(1)
  })

  it('destroys the document after unmount', async () => {
    const ydoc = new Y.Doc()
    const structure = ydoc.getMap('structure')
    const { unmount } = renderHook(() =>
      useOwnedPageDocument(ydoc, 'a', config),
    )
    expect(deepObserverCount(structure)).toBeGreaterThan(0)

    unmount()
    await nextFrame()

    expect(deepObserverCount(structure)).toBe(0)
  })

  it('leaves no document behind from a render React discards', async () => {
    const ydoc = new Y.Doc()
    const structure = ydoc.getMap('structure')
    const { result, unmount } = renderHook(
      () => useOwnedPageDocument(ydoc, 'a', config),
      { reactStrictMode: true },
    )
    expect(result.current).not.toBeNull()

    unmount()
    await nextFrame()

    expect(deepObserverCount(structure)).toBe(0)
  })
})
