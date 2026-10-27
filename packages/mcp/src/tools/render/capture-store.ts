import type { AuthInfo } from '@modelcontextprotocol/server'

import type { CaptureOwner, CaptureStore } from '#stores/capture-store.js'

/** The store and the caller a capture tool acts for. */
export interface CaptureAccess {
  captures: CaptureStore
  captureOwner: CaptureOwner
}

/** Tokens rotate on refresh, so captures belong to the client and subject behind them. */
export function captureOwnerOf(
  auth: Pick<AuthInfo, 'clientId' | 'extra'>,
): CaptureOwner {
  const subject = String(auth.extra?.['subject'] ?? '')
  const id = `${auth.clientId}:${subject}`
  return { id, quota: subject || id }
}
