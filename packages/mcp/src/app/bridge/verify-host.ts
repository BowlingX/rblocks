import { withQuery } from '@rblocks/core/utils/url'

import type { HostBridge } from './host-bridge.js'

/** A page merely framing the app cannot forge a nonce the app's own origin accepts. */
export async function verifyHost(
  bridge: Pick<HostBridge, 'callTool'>,
  verifyUrl: string,
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
) {
  try {
    const result = await bridge.callTool('preview_nonce', {})
    const nonce = (result.structuredContent as { nonce?: unknown } | undefined)
      ?.nonce
    if (result.isError || typeof nonce !== 'string') return false
    const response = await fetchFn(withQuery(verifyUrl, { n: nonce }), {
      credentials: 'omit',
    })
    return response.ok
  } catch {
    return false
  }
}
