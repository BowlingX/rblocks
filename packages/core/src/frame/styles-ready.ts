export function whenStylesReady(
  doc: Document,
  signal: AbortSignal,
): Promise<unknown> {
  const links = Array.from(
    doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
  ).filter((link) => !link.disabled)
  return Promise.all(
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
