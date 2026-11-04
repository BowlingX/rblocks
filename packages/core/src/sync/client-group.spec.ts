import { describe, expect, it } from 'vitest'

import { CLIENT_GROUP_FIELD, ownClients } from './client-group.js'

function awareness(local: Record<string, unknown> | null) {
  return { clientID: 1, getLocalState: () => local }
}

describe('ownClients', () => {
  it('counts the local client and the clients of its group as its own', () => {
    const isOwn = ownClients(awareness({ [CLIENT_GROUP_FIELD]: 'editor' }))
    expect(isOwn(1, null)).toBe(true)
    expect(isOwn(2, { [CLIENT_GROUP_FIELD]: 'editor' })).toBe(true)
    expect(isOwn(3, { [CLIENT_GROUP_FIELD]: 'other' })).toBe(false)
    expect(isOwn(4, {})).toBe(false)
  })

  it('counts no other client as its own while it names no group', () => {
    const peer = { [CLIENT_GROUP_FIELD]: '' }
    expect(ownClients(awareness({}))(2, peer)).toBe(false)
    expect(ownClients(awareness(peer))(2, peer)).toBe(false)
    expect(ownClients(awareness(null))(2, peer)).toBe(false)
  })
})
