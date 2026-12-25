/**
 * Ref of a popup that grows with its content and keeps that height while it is
 * open, so a search that finds less moves nothing. Hands the height to the
 * popup's styles as `--kept-height`.
 */
export function keepHeight(popup: HTMLElement | null) {
  if (!popup) return
  let kept = 0
  const observer = new ResizeObserver(() => {
    const height = popup.offsetHeight
    if (height <= kept) return
    kept = height
    popup.style.setProperty('--kept-height', `${height}px`)
  })
  observer.observe(popup)
  return () => observer.disconnect()
}
