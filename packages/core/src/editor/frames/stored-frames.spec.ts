import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { DEFAULT_FRAMES } from '#viewport'

import {
  addFrame,
  removeFrame,
  resetFrames,
  resizeFrame,
  useStoredFrames,
} from './stored-frames.js'

const KEY = 'rblocks.canvas-frames'

afterEach(() => localStorage.clear())

describe('stored canvas frames', () => {
  it('follow a change in every reader and keep it', () => {
    const readers = [
      renderHook(useStoredFrames),
      renderHook(useStoredFrames),
    ] as const
    expect(readers[0].result.current).toBe(DEFAULT_FRAMES)
    act(() => resizeFrame('page-1', 1440))
    for (const { result } of readers) {
      expect(result.current.map(({ width }) => width)).toEqual([1440, 375])
    }
    expect(renderHook(useStoredFrames).result.current).toBe(
      readers[0].result.current,
    )
  })

  it('take a new frame, lose one and go back to the default ones', () => {
    const { result } = renderHook(useStoredFrames)
    const widths = () => result.current.map(({ width }) => width)
    act(() => expect(addFrame('tablet')).toBe('page-3'))
    expect(widths()).toEqual([1024, 768, 375])
    act(() => expect(addFrame('mobile')).toBeNull())
    act(() => removeFrame('page-1'))
    expect(widths()).toEqual([768, 375])
    act(resetFrames)
    expect(result.current).toEqual(DEFAULT_FRAMES)
  })

  it.each([
    ['no JSON', '['],
    ['no frame', '[]'],
    [
      'too many frames',
      JSON.stringify(['a', 'b', 'c', 'd'].map((id) => ({ id, width: 400 }))),
    ],
    [
      'two frames of one id',
      JSON.stringify([
        { id: 'a', width: 400 },
        { id: 'a', width: 800 },
      ]),
    ],
    ['a width past the limits', JSON.stringify([{ id: 'a', width: 9000 }])],
  ])('are the default ones with %s stored', (_, stored) => {
    localStorage.setItem(KEY, stored)
    expect(renderHook(useStoredFrames).result.current).toBe(DEFAULT_FRAMES)
  })
})
