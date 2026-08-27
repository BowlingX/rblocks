import type { HostBridge } from './host-bridge.js'

/**
 * Only a parent connected to this server can hand over a nonce the app's own
 * origin accepts; a page merely framing the app cannot forge one.
 */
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
    const response = await fetchFn(
      `${verifyUrl}?n=${encodeURIComponent(nonce)}`,
      { credentials: 'omit' },
    )
    return response.ok
  } catch {
    return false
  }
}
