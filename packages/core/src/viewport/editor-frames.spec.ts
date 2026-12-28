import { describe, expect, it } from 'vitest'

import { DEFAULT_FRAMES, editorFrameList } from './editor-frames.js'

describe('editorFrameList', () => {
  it('gives each canvas frame the viewport its width stands for', () => {
    expect(editorFrameList(DEFAULT_FRAMES)).toEqual([
      {
        role: 'primary',
        id: 'page-1',
        viewport: 'desktop',
        width: 1024,
        height: 768,
      },
      {
        role: 'secondary',
        id: 'page-2',
        viewport: 'mobile',
        width: 375,
        height: 812,
      },
    ])
  })
  it('makes the first frame the primary one, whatever its width', () => {
    const frames = editorFrameList([
      { id: 'a', width: 600 },
      { id: 'b', width: 1440 },
      { id: 'c', width: 1100 },
    ])
    expect(frames.map(({ role, viewport }) => [role, viewport])).toEqual([
      ['primary', 'mobile'],
      ['secondary', 'desktop'],
      ['secondary', 'desktop'],
    ])
  })
})
