import type { PreviewStatus } from '#preview'

import { PreviewRefusedError, renewPreview } from './submit-settings.js'

const RENEW_AHEAD_S = 60
const SHARED_AHEAD_S = 30
const MIN_GAP_S = 30
const FIRST_RETRY_S = 15
const MAX_RETRY_S = 60
const MAX_TIMEOUT_MS = 2_147_483_647

interface RenewalOptions {
  action: string
  authUrl: string
  /** Null once the session ended: renews at once and reloads into drafts. */
  session: PreviewStatus | null
  onEnded: () => void
}

/** Renews shortly before expiry and shares each renewal, which reschedules the site's other tabs; unavailable renewals retry while the session lasts. Returns the cleanup. */
export function scheduleRenewal({
  action,
  authUrl,
  session,
  onEnded,
}: RenewalOptions) {
  const channel = new BroadcastChannel(
    `rblocks-preview:${new URL(action, window.location.href).href}`,
  )
  const share = channel.postMessage.bind(channel)
  let timer: ReturnType<typeof setTimeout> | undefined
  let validUntil = 0
  let failures = 0
  let stopped = false

  const wait = (seconds: number) => {
    clearTimeout(timer)
    timer = setTimeout(renew, Math.min(MAX_TIMEOUT_MS, seconds * 1000))
  }
  const extend = (expiresIn: number, ahead: number, minimum = MIN_GAP_S) => {
    validUntil = Date.now() + expiresIn * 1000
    failures = 0
    wait(Math.max(minimum, expiresIn - ahead))
  }
  const renewed = (expiresIn: number) => {
    if (stopped) return
    share(expiresIn)
    if (session) extend(expiresIn, RENEW_AHEAD_S)
    else window.location.reload()
  }
  const failed = (error: unknown) => {
    if (stopped) return
    const delay = Math.min(FIRST_RETRY_S * 2 ** failures++, MAX_RETRY_S)
    const lasts = Date.now() + delay * 1000 < validUntil
    if (lasts && !(error instanceof PreviewRefusedError)) wait(delay)
    else onEnded()
  }
  function renew() {
    void renewPreview({
      action,
      authUrl,
      site: window.location.origin,
      context: session?.context,
    }).then(renewed, failed)
  }

  channel.addEventListener('message', (event: MessageEvent<number>) =>
    extend(event.data, SHARED_AHEAD_S),
  )
  if (session) extend(session.expiresIn, RENEW_AHEAD_S, 0)
  else wait(0)
  return () => {
    stopped = true
    clearTimeout(timer)
    channel.close()
  }
}
