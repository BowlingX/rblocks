import { createVirtualAwareness } from '@rblocks/core/internal/editor/virtual-room/virtual-awareness.js'
import { HOLD_MS } from '@rblocks/core/sync/awareness'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { selectionPresence } from './selection-presence.js'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

function editingOf(awareness: ReturnType<typeof createVirtualAwareness>) {
  return awareness.getLocalState()?.['editing']
}

it('claims the selected nodes and lets a replaced selection linger for the hold time', () => {
  const awareness = createVirtualAwareness(1)
  const presence = selectionPresence(awareness, 'root')
  presence.claim(['a', 'b'])
  expect(editingOf(awareness)).toEqual({
    doc: 'root',
    targets: [{ node: 'a' }, { node: 'b' }],
  })
  presence.claim(['c'])
  expect(editingOf(awareness)).toEqual({
    doc: 'root',
    targets: [{ node: 'a' }, { node: 'b' }, { node: 'c' }],
  })
  vi.advanceTimersByTime(HOLD_MS)
  expect(editingOf(awareness)).toEqual({
    doc: 'root',
    targets: [{ node: 'c' }],
  })
  presence.claim([])
  vi.advanceTimersByTime(HOLD_MS)
  expect(editingOf(awareness)).toBeNull()
})

it('withdraws every claim at once on release', () => {
  const awareness = createVirtualAwareness(1)
  const presence = selectionPresence(awareness, 'root')
  presence.claim(['a'])
  presence.claim(['b'])
  presence.release()
  expect(editingOf(awareness)).toBeNull()
  vi.advanceTimersByTime(HOLD_MS)
  expect(editingOf(awareness)).toBeNull()
})
