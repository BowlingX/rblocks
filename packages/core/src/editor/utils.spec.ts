import { describe, expect, it } from 'vitest'

import { getSiblingDirection } from './utils.js'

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
