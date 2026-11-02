import { describe, expect, it } from 'vitest'

import { DEFAULT_FRAMES, editorFrameList } from './editor-frames.js'

describe('editorFrameList', () => {
  it('sizes each canvas frame by the viewport of its role', () => {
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
})
