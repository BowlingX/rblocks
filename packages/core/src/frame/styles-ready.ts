const STYLES_READY_TIMEOUT_MS = 2000

async function whenLinksLoad(links: HTMLLinkElement[], signal: AbortSignal) {
  await Promise.all(
    links.map((link) =>
      link.sheet
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            const done = () => resolve()
            link.addEventListener('load', done, { once: true, signal })
            link.addEventListener('error', done, { once: true, signal })
          }),
    ),
  )
}

export function whenStylesReady(
  doc: Document,
  signal: AbortSignal,
  timeoutMs = STYLES_READY_TIMEOUT_MS,
) {
  const links = Array.from(
    doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
  ).filter((link) => !link.disabled)

  if (links.length === 0) return Promise.resolve()

  const settled = new AbortController()
  signal.addEventListener('abort', () => settled.abort(), { once: true })

  // A stylesheet request that never settles would otherwise gate the iframe
  // portal forever, leaving the frame permanently blank.
  const deadline = new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, timeoutMs)
    settled.signal.addEventListener('abort', () => clearTimeout(timer), {
      once: true,
    })
  })

  return Promise.race([whenLinksLoad(links, signal), deadline]).finally(() =>
    settled.abort(),
  )
}
