import { recoverSession } from '@rblocks/core/internal/app/session-expired/session-recovery.js'
import { expect, waitFor } from 'storybook/test'

import preview from '#.storybook/preview'
import { createNativePeer } from '#__fixtures__/native-peer.js'
import { BridgeSession } from '#bridge'

import { useSessionRenewal } from './session-renewal.js'

function SessionRenewal() {
  useSessionRenewal()
  return null
}

const meta = preview.meta({ title: 'Session/SessionRenewal' })

let peer = createNativePeer()

/** Asks native to renew a web session the server refused, once for failures that arrive together, and tells the page whether it did. */
export const Renewal = meta.story({
  beforeEach: () => {
    peer = createNativePeer()
  },
  render: () => (
    <BridgeSession transport={peer.transport} surface="canvas">
      <SessionRenewal />
    </BridgeSession>
  ),
  play: async () => {
    await waitFor(() => expect(peer.last('hello')).toBeDefined())
    const together = [
      recoverSession('graphql'),
      recoverSession('collaboration'),
    ]
    expect(await Promise.all(together)).toEqual([true, true])
    expect(peer.all('session.renew')).toEqual([{ reason: 'graphql' }])
    peer.renewing(false)
    expect(await recoverSession('collaboration')).toBe(false)
    expect(peer.last('session.renew')).toEqual({ reason: 'collaboration' })
  },
})
