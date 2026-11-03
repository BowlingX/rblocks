import { describe, expect, it } from 'vitest'

import { CLIENT_GROUP_FIELD, isOwnClient } from './client-group.js'

function awareness(local: Record<string, unknown> | null) {
  return { clientID: 1, getLocalState: () => local }
}

describe('isOwnClient', () => {
  it('counts the local client and the clients of its group as its own', () => {
    const grouped = awareness({ [CLIENT_GROUP_FIELD]: 'editor' })
    expect(isOwnClient(grouped, 1, null)).toBe(true)
    expect(isOwnClient(grouped, 2, { [CLIENT_GROUP_FIELD]: 'editor' })).toBe(
      true,
    )
    expect(isOwnClient(grouped, 3, { [CLIENT_GROUP_FIELD]: 'other' })).toBe(
      false,
    )
    expect(isOwnClient(grouped, 4, {})).toBe(false)
  })

  it('counts no other client as its own while it names no group', () => {
    const peer = { [CLIENT_GROUP_FIELD]: '' }
    expect(isOwnClient(awareness({}), 2, peer)).toBe(false)
    expect(isOwnClient(awareness(peer), 2, peer)).toBe(false)
    expect(isOwnClient(awareness(null), 2, peer)).toBe(false)
  })
})
