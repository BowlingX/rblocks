import { describe, expect, it, vi } from 'vitest'

import {
  type EditorApiHandles,
  createApiFanout,
  registerApiHandle,
} from './api-registry.js'

describe('createApiFanout', () => {
  it('calls every registered handle and returns the first result', () => {
    const handles: EditorApiHandles = new Map()
    const first = { slideIndex: vi.fn(() => 2) }
    const second = { slideIndex: vi.fn(() => 5) }
    registerApiHandle(handles, 'node', first)
    registerApiHandle(handles, 'node', second)

    expect(createApiFanout(handles, 'node')['slideIndex']?.()).toBe(2)
    expect(first.slideIndex).toHaveBeenCalledOnce()
    expect(second.slideIndex).toHaveBeenCalledOnce()
  })
})
