import { describe, expect, it } from 'vitest'

import { getNearestIframeEntry, getSiblingDirection } from './utils.js'

function buildSlot(rects: DOMRect[], { rectOnWrapper = false } = {}) {
  const slot = document.createElement('div')
  slot.dataset['slot'] = 'slides'

  return rects.map((rect, index) => {
    const wrapper = document.createElement('div')
    wrapper.dataset['nodeId'] = `node-${index}`
    const child = document.createElement('section')
    if (rectOnWrapper) {
      wrapper.getBoundingClientRect = () => rect
    } else {
      child.getBoundingClientRect = () => rect
    }
    wrapper.append(child)
    slot.append(wrapper)
    return wrapper
  })
}

function makeIframe(rect: DOMRect) {
  return {
    contentWindow: {},
    getBoundingClientRect: () => rect,
  } as unknown as HTMLIFrameElement
}

function makeIframeMap(entries: [string, HTMLIFrameElement | null][]) {
  return new Map(
    entries.map(([id, iframe]) => [id, { id, iframeRef: { current: iframe } }]),
  )
}

describe('getNearestIframeEntry', () => {
  const primary = makeIframe(new DOMRect(0, 0, 400, 800))
  const secondary = makeIframe(new DOMRect(500, 0, 400, 800))
  const iframes = makeIframeMap([
    ['primary', primary],
    ['secondary', secondary],
  ])

  it('returns the frame under the pointer', () => {
    expect(getNearestIframeEntry(iframes, 600, 100)).toEqual({
      iframeId: 'secondary',
      iframe: secondary,
    })
  })

  it.each([
    [470, 'secondary'],
    [430, 'primary'],
  ])(
    'picks the frame with the smallest edge distance (x=%i)',
    (x, expected) => {
      expect(getNearestIframeEntry(iframes, x, 100)?.iframeId).toBe(expected)
    },
  )

  it('prefers the first registered frame on ties', () => {
    const rect = new DOMRect(0, 0, 400, 800)
    const tied = makeIframeMap([
      ['primary', makeIframe(rect)],
      ['secondary', makeIframe(rect)],
    ])

    expect(getNearestIframeEntry(tied, 200, 100)?.iframeId).toBe('primary')
  })

  it('skips unmounted frames', () => {
    const withUnmounted = makeIframeMap([
      ['primary', null],
      ['secondary', secondary],
    ])

    expect(getNearestIframeEntry(withUnmounted, 10, 10)?.iframeId).toBe(
      'secondary',
    )
  })

  it('returns null without registered frames', () => {
    expect(getNearestIframeEntry(makeIframeMap([]), 10, 10)).toBeNull()
  })
})

describe('getSiblingDirection', () => {
  it('detects horizontal flow when display:contents wrappers sit side by side', () => {
    const wrappers = buildSlot([
      new DOMRect(0, 0, 1000, 600),
      new DOMRect(1000, 0, 1000, 600),
      new DOMRect(2000, 0, 1000, 600),
    ])

    expect(getSiblingDirection(wrappers[0]!)).toBe('horizontal')
    expect(getSiblingDirection(wrappers[1]!)).toBe('horizontal')
    expect(getSiblingDirection(wrappers[2]!)).toBe('horizontal')
  })

  it('detects horizontal flow when the next slide is parked further right with a gap', () => {
    const wrappers = buildSlot([
      new DOMRect(0, 0, 1000, 600),
      new DOMRect(2230, 0, 1000, 600),
    ])

    expect(getSiblingDirection(wrappers[0]!)).toBe('horizontal')
  })

  it('detects vertical flow for stacked block-level nodes', () => {
    const wrappers = buildSlot(
      [new DOMRect(0, 0, 1000, 300), new DOMRect(0, 300, 1000, 300)],
      { rectOnWrapper: true },
    )

    expect(getSiblingDirection(wrappers[0]!)).toBe('vertical')
    expect(getSiblingDirection(wrappers[1]!)).toBe('vertical')
  })

  it('defaults to vertical when siblings have no measurable rect', () => {
    const wrappers = buildSlot([
      new DOMRect(0, 0, 1000, 600),
      new DOMRect(0, 0, 0, 0),
    ])

    expect(getSiblingDirection(wrappers[0]!)).toBe('vertical')
  })

  it('falls back to the container flex direction when siblings are stacked', () => {
    const wrappers = buildSlot([
      new DOMRect(0, 0, 1000, 600),
      new DOMRect(0, 0, 1000, 600),
      new DOMRect(0, 0, 1000, 600),
    ])
    const slot = wrappers[0]!.parentElement!
    slot.style.display = 'contents'
    const track = document.createElement('div')
    track.style.display = 'flex'
    track.style.flexDirection = 'row'
    track.append(slot)

    expect(getSiblingDirection(wrappers[0]!)).toBe('horizontal')
    expect(getSiblingDirection(wrappers[1]!)).toBe('horizontal')
  })

  it('keeps the vertical default for stacked siblings in a flex column', () => {
    const wrappers = buildSlot([
      new DOMRect(0, 0, 1000, 600),
      new DOMRect(0, 0, 1000, 600),
    ])
    const slot = wrappers[0]!.parentElement!
    slot.style.display = 'contents'
    const track = document.createElement('div')
    track.style.display = 'flex'
    track.style.flexDirection = 'column'
    track.append(slot)

    expect(getSiblingDirection(wrappers[0]!)).toBe('vertical')
  })
})
