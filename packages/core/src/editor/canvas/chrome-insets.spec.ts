import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  getCachedChromeInsets,
  getChromeInsets,
  resetChromeInsetsCache,
} from './chrome-insets.js'

const GAP = 16

function addTopbar() {
  const topbar = document.createElement('div')
  topbar.dataset['blocksTopbar'] = ''
  topbar.getBoundingClientRect = () => new DOMRect(0, 0, 1024, 48)
  document.body.append(topbar)
  return topbar
}

describe('getChromeInsets', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('returns zero insets when no topbar is mounted', () => {
    expect(getChromeInsets()).toEqual({ top: 0, right: 0, bottom: 0, left: 0 })
  })

  it('offsets the top inset by the topbar bottom edge plus the gap', () => {
    addTopbar()
    expect(getChromeInsets().top).toBe(48 + GAP)
  })

  it('offsets the left inset by the left sidebar right edge', () => {
    addTopbar()
    const sidebar = document.createElement('div')
    sidebar.dataset['position'] = 'left'
    sidebar.getBoundingClientRect = () => new DOMRect(0, 0, 240, 800)
    document.body.append(sidebar)

    expect(getChromeInsets().left).toBe(240 + GAP)
  })

  it('measures the right inset from the viewport edge inward', () => {
    addTopbar()
    const sidebar = document.createElement('div')
    sidebar.dataset['position'] = 'right'
    sidebar.getBoundingClientRect = () =>
      new DOMRect(window.innerWidth - 300, 0, 300, 800)
    document.body.append(sidebar)

    expect(getChromeInsets().right).toBe(300 + GAP)
  })

  it('measures the bottom inset from the floating bottom bar top edge', () => {
    const bar = document.createElement('div')
    bar.dataset['blocksBottomBar'] = ''
    bar.getBoundingClientRect = () =>
      new DOMRect(400, window.innerHeight - 80, 300, 48)
    document.body.append(bar)

    expect(getChromeInsets().bottom).toBe(80 + GAP)
  })
})

describe('getCachedChromeInsets', () => {
  let now = 0

  beforeEach(() => {
    now = 1000
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    resetChromeInsetsCache()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    resetChromeInsetsCache()
    document.body.replaceChildren()
  })

  it('reuses the previous measurement inside the TTL', () => {
    expect(getCachedChromeInsets().top).toBe(0)

    addTopbar()
    now += 99

    expect(getCachedChromeInsets().top).toBe(0)
  })

  it('remeasures once the TTL has elapsed', () => {
    expect(getCachedChromeInsets().top).toBe(0)

    addTopbar()
    now += 101

    expect(getCachedChromeInsets().top).toBe(48 + GAP)
  })

  it('remeasures immediately after a reset', () => {
    expect(getCachedChromeInsets().top).toBe(0)

    addTopbar()
    resetChromeInsetsCache()

    expect(getCachedChromeInsets().top).toBe(48 + GAP)
  })
})
