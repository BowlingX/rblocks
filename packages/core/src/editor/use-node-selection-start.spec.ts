import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getActiveEditorStore } from './editor-store-context.js'
import { useNodeSelectionStart } from './use-node-selection-start.js'

const select = (selectedNodeId: string | null) =>
  act(() => getActiveEditorStore().setState({ selectedNodeId }))

describe('useNodeSelectionStart', () => {
  beforeEach(() => select(null))

  it('fires once when a selection starts', () => {
    const onStart = vi.fn()
    renderHook(() => useNodeSelectionStart(onStart))
    select('a')
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('ignores switching between selected nodes', () => {
    const onStart = vi.fn()
    renderHook(() => useNodeSelectionStart(onStart))
    select('a')
    select('b')
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('fires again after the selection was cleared', () => {
    const onStart = vi.fn()
    renderHook(() => useNodeSelectionStart(onStart))
    select('a')
    select(null)
    select('c')
    expect(onStart).toHaveBeenCalledTimes(2)
  })
})
