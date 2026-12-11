const FRAME_LIMIT = 50

/** Resolves after the next frame, or after `FRAME_LIMIT` ms where the page draws none, as in a hidden web view. */
function frame() {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, FRAME_LIMIT)
    requestAnimationFrame(() => {
      clearTimeout(timer)
      resolve()
    })
  })
}

async function frames(count: number): Promise<void> {
  if (count <= 0) return
  await frame()
  return frames(count - 1)
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, ms)))

const frameOf = (tile: Element) => tile.querySelector('iframe')

/** Whether a tile's preview measured its content and shows. */
const shows = (tile: Element) =>
  frameOf(tile)?.parentElement?.style.opacity === '1'

/** Resolves once the fonts and images inside a tile's preview loaded. */
async function loaded(tile: Element) {
  const inner = frameOf(tile)?.contentDocument
  if (!inner) return
  await inner.fonts.ready
  await Promise.all(
    [...inner.images].map((image) =>
      image.complete ? null : image.decode().catch(() => null),
    ),
  )
}

/** Waits until every tile under `root` shows its preview with its fonts and images, at most `limit` ms; returns the types that don't show then. */
export async function settled(root: HTMLElement, limit: number) {
  const deadline = performance.now() + limit
  const tiles = [...root.querySelectorAll<HTMLElement>('[data-type]')]
  const drawn = tiles.filter((tile) => frameOf(tile) !== null)
  const shown = async (): Promise<void> => {
    if (drawn.every((tile) => shows(tile)) || performance.now() >= deadline)
      return
    await frame()
    return shown()
  }
  await shown()
  await Promise.race([
    Promise.all(drawn.map((tile) => loaded(tile))),
    wait(deadline - performance.now()),
  ])
  await frames(2)
  return tiles
    .filter((tile) => !shows(tile))
    .map((tile) => tile.dataset['type']!)
}
