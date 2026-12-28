import { forceRootStyles } from './frame-root.js'

const MIN_LOOP_SYNCS = 3
const MAX_LOOP_SYNCS = 60
const PROBES_PX = [5, 7]
export const HELD_PROBE_PX = 5

let warned = false

function warnViewportLoop() {
  if (warned) return
  warned = true
  console.warn(
    'An editor frame kept growing with its own height: content sized in viewport units, such as `min-height: 100svh`, grows with the frame. The frame stopped growing; size such content with `min-height: var(--rblocks-viewport-height, 100svh)`.',
  )
}

/**
 * Prepares a frame whose height follows its content: its `<html>` and
 * `<body>` take no height from the frame, which would only let it grow, and
 * keep no room for a scrollbar, and `--rblocks-viewport-height` names the
 * height of the viewport it stands for.
 */
export function sizeFrameToContent(
  frameDocument: Document,
  viewportHeight: number,
) {
  forceRootStyles(frameDocument, {
    'min-height': '0',
    height: 'auto',
    'scrollbar-gutter': 'auto',
  })
  frameDocument.documentElement.style.setProperty(
    '--rblocks-viewport-height',
    `${viewportHeight}px`,
  )
}

const newLoop = () => ({ syncs: 0, growth: 0, probes: 0 })

/**
 * Maps the content height of a frame to the height the frame takes. Content
 * that grows with the frame itself, like a `min-height: 100svh` or `150svh`
 * block followed by more, would grow it forever. Once the content kept growing
 * by a steady factor of at least one of the frame's own last growth, within
 * rounding and with no DOM change in between, by more than `viewportHeight` or
 * for `MAX_LOOP_SYNCS` syncs, the guard twice grows the frame a few pixels past
 * the measured height, more than rounding accounts for: content that follows
 * the frame follows those by the same factor, and the guard then holds it. While
 * held, other growth still grows the frame by as much, again with a few pixels
 * more, and shrinking content lets it go.
 */
export function createGrowthGuard(viewportHeight: number) {
  let height = 0
  let content = 0
  let grown = 0
  let ratio = 0
  let held = false
  let loop = newLoop()

  const resize = (to: number) => {
    grown = to - height
    height = to
    return height
  }

  const hold = () => {
    grown = 0
    return height
  }

  const followsRatio = (delta: number) =>
    Math.abs(delta - ratio * grown) <= Math.ceil(ratio) + 1

  const heldStep = (delta: number, followable: boolean) =>
    delta === 0 || (followable && followsRatio(delta))
      ? hold()
      : resize(height + delta + HELD_PROBE_PX)

  const loopStep = (measured: number, delta: number) => {
    if (!followsRatio(delta)) loop = newLoop()
    if (loop.probes === 0) ratio = delta / grown
    loop.syncs += 1
    loop.growth += delta
    const runaway =
      loop.syncs >= MIN_LOOP_SYNCS &&
      (loop.growth > viewportHeight || loop.syncs > MAX_LOOP_SYNCS)
    if (!runaway) return resize(measured)
    const probe = PROBES_PX[loop.probes++]
    if (probe !== undefined) return resize(measured + probe)
    held = true
    warnViewportLoop()
    return hold()
  }

  return {
    follow(measured: number, domChanged: boolean) {
      const delta = measured - content
      content = measured
      const followable = !domChanged && grown > 0
      if (held && delta >= 0) return heldStep(delta, followable)
      held = false
      if (followable && delta >= grown) return loopStep(measured, delta)
      loop = newLoop()
      return resize(measured)
    },
    /** Starts over with the content of a frame `viewportHeight` tall; content known to follow the frame stays known. */
    restart(measured: number) {
      height = viewportHeight
      content = measured
      loop = newLoop()
      return resize(measured)
    },
  }
}
