import { describe, expect, it } from 'vitest'

import {
  DEFAULT_FRAMES,
  editorFrameList,
  missingViewports,
  withFrame,
  withFrameWidth,
  withoutFrame,
} from './editor-frames.js'

describe('editorFrameList', () => {
  it('gives each canvas frame the viewport its width stands for', () => {
    expect(editorFrameList(DEFAULT_FRAMES)).toEqual([
      {
        role: 'primary',
        id: 'page-1',
        sizeId: 'page-1',
        viewport: 'desktop',
        width: 1024,
        height: 768,
      },
      {
        role: 'secondary',
        id: 'page-2',
        sizeId: 'page-2',
        viewport: 'mobile',
        width: 375,
        height: 812,
      },
    ])
  })
  it('keeps the ids of two canvases apart', () => {
    const [frame] = editorFrameList(DEFAULT_FRAMES, 'editor-')
    expect([frame?.id, frame?.sizeId]).toEqual(['editor-page-1', 'page-1'])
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

describe('changing the canvas frames', () => {
  const full = withFrame(DEFAULT_FRAMES, 'tablet')

  it('adds a frame of the usual width before the narrower ones, with a free id', () => {
    expect(full).toEqual([
      { id: 'page-1', width: 1024 },
      { id: 'page-3', width: 768 },
      { id: 'page-2', width: 375 },
    ])
    expect(withFrame([{ id: 'page-2', width: 1440 }], 'mobile')).toEqual([
      { id: 'page-2', width: 1440 },
      { id: 'page-1', width: 375 },
    ])
  })

  it('adds nothing to a full canvas', () => {
    expect(withFrame(full, 'mobile')).toBe(full)
    expect(missingViewports(full)).toEqual([])
  })

  it('offers the viewports no frame shows', () => {
    expect(missingViewports(DEFAULT_FRAMES)).toEqual(['tablet'])
    expect(missingViewports([{ id: 'page-1', width: 1440 }])).toEqual([
      'tablet',
      'mobile',
    ])
    expect(
      missingViewports([
        { id: 'page-1', width: 1440 },
        { id: 'page-2', width: 1100 },
      ]),
    ).toEqual(['tablet', 'mobile'])
  })

  it('resizes a frame in its place, within the limits', () => {
    expect(withFrameWidth(DEFAULT_FRAMES, 'page-2', 1200.4)).toEqual([
      { id: 'page-1', width: 1024 },
      { id: 'page-2', width: 1200 },
    ])
    expect(withFrameWidth(DEFAULT_FRAMES, 'page-1', 9000)[0]?.width).toBe(3840)
    expect(withFrameWidth(DEFAULT_FRAMES, 'page-1', 1)[0]?.width).toBe(240)
  })

  it('removes a frame, but never the last one', () => {
    const last = withoutFrame(DEFAULT_FRAMES, 'page-1')
    expect(last).toEqual([{ id: 'page-2', width: 375 }])
    expect(withoutFrame(last, 'page-2')).toBe(last)
  })
})
