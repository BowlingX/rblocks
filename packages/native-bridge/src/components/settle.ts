const FRAME_LIMIT = 50
/** How long the tiles that don't show yet have to follow the latest one that does, in ms. */
const GRACE = 200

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

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, Math.max(0, ms)))

const frameOf = (tile: Element) => tile.querySelector('iframe')

/** Whether a tile's preview measured its content and shows. */
function shows(tile: Element) {
  const preview = frameOf(tile)?.parentElement
  return !!preview && getComputedStyle(preview).opacity === '1'
}

/** Waits until every tile shows, at most until `deadline`; each one that shows gives the others `GRACE` ms to follow, which `until` tells for the `before` that showed last time. */
async function shown(
  tiles: readonly Element[],
  deadline: number,
  before = 0,
  until = deadline,
): Promise<void> {
  const now = performance.now()
  const count = tiles.filter((tile) => shows(tile)).length
  const end = count > before ? Math.min(deadline, now + GRACE) : until
  if (count === tiles.length || now >= end) return
  await frame()
  return shown(tiles, deadline, count, end)
}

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

/** Waits until the tiles under `root` show their previews with their fonts and images, at most `limit` ms and no longer than `GRACE` ms for those that don't follow the others; returns the types that don't show then. */
export async function settled(root: HTMLElement, limit: number) {
  const deadline = performance.now() + limit
  const tiles = [...root.querySelectorAll<HTMLElement>('[data-type]')]
  const drawn = tiles.filter((tile) => frameOf(tile) !== null)
  await shown(drawn, deadline)
  await Promise.race([
    Promise.all(drawn.map((tile) => loaded(tile))),
    wait(deadline - performance.now()),
  ])
  await frame()
  await frame()
  return tiles
    .filter((tile) => !shows(tile))
    .map((tile) => tile.dataset['type']!)
}
