const SRCDOC_COMMIT_TIMEOUT_MS = 2000

export function whenSrcdocCommitted(
  iframe: HTMLIFrameElement,
  callback: () => void,
  signal: AbortSignal,
  timeoutMs = SRCDOC_COMMIT_TIMEOUT_MS,
) {
  const run = () => {
    if (iframe.contentDocument?.URL !== 'about:srcdoc') return
    clearTimeout(timer)
    callback()
  }

  // Chromium does not always report `about:srcdoc`, and a `load` that fired
  // before this ran would never arrive. Fall back to whatever document the
  // frame has rather than gating its content forever.
  const timer = setTimeout(() => {
    if (iframe.contentDocument?.body) callback()
  }, timeoutMs)
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true })

  run()
  iframe.addEventListener('load', run, { signal })
}
