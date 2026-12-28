import { editorFrameList } from '@rblocks/core/viewport'
import { describe, expect, it } from 'vitest'

import { canvasFrame } from './frame-capture.js'

const frames = editorFrameList([
  { id: 'wide', width: 1440 },
  { id: 'desktop', width: 1024 },
  { id: 'tablet', width: 820 },
])

describe('canvasFrame', () => {
  it('finds a frame by its viewport, its width or both, and the first one by default', () => {
    expect(canvasFrame(frames, {}).id).toBe('wide')
    expect(canvasFrame(frames, { viewport: 'desktop' }).id).toBe('wide')
    expect(canvasFrame(frames, { width: 1024 }).id).toBe('desktop')
    expect(canvasFrame(frames, { viewport: 'tablet', width: 820 }).id).toBe(
      'tablet',
    )
  })

  it('lists the frames where none is as asked for', () => {
    expect(() => canvasFrame(frames, { viewport: 'mobile' })).toThrow(
      'It shows: desktop (1440), desktop (1024), tablet (820).',
    )
    expect(() => canvasFrame(frames, { viewport: 'tablet', width: 1 })).toThrow(
      'The canvas shows no such frame.',
    )
  })
})
