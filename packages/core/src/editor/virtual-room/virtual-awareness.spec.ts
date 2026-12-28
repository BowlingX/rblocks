import { describe, expect, it, vi } from 'vitest'

import { computeRemotePointers } from '../presence/pointer-presence.js'
import { createVirtualAwareness } from './virtual-awareness.js'

const ANCHOR = { frame: 1024, node: null, x: 10, y: 20 }
const POINTER = { ...ANCHOR, doc: 'root' }

describe('createVirtualAwareness', () => {
  it('emits added, updated and removed change events', () => {
    const awareness = createVirtualAwareness(1)
    const changes: unknown[] = []
    awareness.on('change', ((change: unknown) => {
      changes.push(change)
    }) as () => void)

    awareness.setRemoteState(2, { user: { name: 'A', color: '#000000' } })
    awareness.setRemoteState(2, { user: { name: 'B', color: '#000000' } })
    awareness.setRemoteState(2, null)

    expect(changes).toEqual([
      { added: [2], updated: [], removed: [] },
      { added: [], updated: [2], removed: [] },
      { added: [], updated: [], removed: [2] },
    ])
  })

  it('writes client-view fields under the right client and merges fields', () => {
    const awareness = createVirtualAwareness(1)
    const view = awareness.clientView(7)

    view.setLocalStateField('user', { name: 'Agent', color: '#7c3aed' })
    view.setLocalStateField('pointer', POINTER)

    expect(awareness.getStates().get(7)).toEqual({
      user: { name: 'Agent', color: '#7c3aed' },
      pointer: POINTER,
    })
    expect(view.getLocalState()).toEqual(awareness.getStates().get(7))
    expect(awareness.getLocalState()).toEqual({})
  })

  it('feeds remote pointer computation with client-view state', () => {
    const awareness = createVirtualAwareness(1)
    const view = awareness.clientView(7)
    view.setLocalStateField('user', { name: 'Agent', color: '#7c3aed' })
    view.setLocalStateField('pointer', POINTER)

    expect(computeRemotePointers(awareness, 'root')).toEqual([
      { clientId: 7, name: 'Agent', color: '#7c3aed', ...ANCHOR },
    ])
    expect(computeRemotePointers(awareness, 'other')).toEqual([])
  })

  it('keeps the local client out of remote pointers', () => {
    const awareness = createVirtualAwareness(1)
    awareness.setLocalState({
      user: { name: 'Me', color: '#111111' },
      pointer: POINTER,
    })

    expect(computeRemotePointers(awareness, 'root')).toEqual([])
  })

  it('ignores writes and stops emitting after destroy', () => {
    const awareness = createVirtualAwareness(1)
    const handler = vi.fn()
    awareness.on('change', handler)

    awareness.destroy()
    awareness.setRemoteState(2, { user: { name: 'A', color: '#000000' } })
    awareness.setLocalStateField('pointer', null)

    expect(handler).not.toHaveBeenCalled()
    expect(awareness.getStates().size).toBe(0)
  })
})
