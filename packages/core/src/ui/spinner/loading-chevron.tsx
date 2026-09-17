'use client'

import {
  type ComponentProps,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import { cx } from 'cva'

import { prefersReducedMotion } from '#utils/reduced-motion.js'

import styles from './loading-chevron.module.css'

/** Loading shorter than this (e.g. a cache hit) never shows the ring. */
const SHOW_DELAY_MS = 150
/** Shortest time the ring stays once shown, so it never flickers. */
const MIN_LOADING_MS = 350
const MORPH_MS = 220
const SPIN_MS = 700

const CHEVRON = 'M6 9 C8 11 10 13 12 15 C13 14 14 13 15 12 C16 11 17 10 18 9'
const RING_STYLE = { d: 'var(--blocks-loading-chevron-shape-ring)' }

const SPIN_FRAMES = [
  { transform: 'rotate(0deg)' },
  { transform: 'rotate(360deg)' },
]

function useHeldLoading(loading: boolean) {
  const [held, setHeld] = useState(false)
  const shownAt = useRef(0)
  useEffect(() => {
    if (loading) {
      const timer = setTimeout(() => {
        shownAt.current = Date.now()
        setHeld(true)
      }, SHOW_DELAY_MS)
      return () => clearTimeout(timer)
    }
    const remaining = MIN_LOADING_MS - (Date.now() - shownAt.current)
    if (remaining <= 0) {
      setHeld(false)
      return
    }
    const timer = setTimeout(() => setHeld(false), remaining)
    return () => clearTimeout(timer)
  }, [loading])
  return held
}

function currentAngle(element: SVGPathElement) {
  const { a, b } = new DOMMatrix(getComputedStyle(element).transform)
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
}

/** The ring's spin, and the settle that brings it upright before it bends back. */
class Rotation {
  private spin: Animation | null = null
  private settle: Animation | null = null

  constructor(private readonly path: SVGPathElement) {}

  /** Starts spinning, or resumes from the current angle when mid-settle. */
  start() {
    this.path.style.transition = `d ${MORPH_MS}ms ease-in-out`
    if (prefersReducedMotion()) return
    const resumeAt = this.settle ? currentAngle(this.path) : 0
    this.settle?.cancel()
    this.settle = null
    this.spin ??= this.path.animate(SPIN_FRAMES, {
      duration: SPIN_MS,
      iterations: Infinity,
      delay: MORPH_MS,
    })
    this.spin.currentTime =
      resumeAt > 0 ? MORPH_MS + (resumeAt / 360) * SPIN_MS : 0
    this.spin.play()
  }

  /** Eases the ring onwards to upright, always in the spin direction, then bends it back. */
  stop() {
    if (this.spin?.playState !== 'running') return
    const spun = Math.max(0, Number(this.spin.currentTime ?? 0) - MORPH_MS)
    this.spin.cancel()
    const angle = ((spun % SPIN_MS) / SPIN_MS) * 360
    const settleMs = ((360 - angle) / 360) * SPIN_MS * 1.5
    const bendDelayMs = Math.max(0, settleMs - MORPH_MS / 2)
    this.path.style.transition = `d ${MORPH_MS}ms ease-in-out ${bendDelayMs}ms`
    const settle = this.path.animate(
      [{ transform: `rotate(${angle}deg)` }, { transform: 'rotate(360deg)' }],
      { duration: settleMs, easing: 'ease-out', fill: 'forwards' },
    )
    this.settle = settle
    const release = () => {
      if (this.settle === settle) this.settle = null
      settle.cancel()
      return null
    }
    void settle.finished.then(release, () => null)
  }

  dispose() {
    this.spin?.cancel()
    this.settle?.cancel()
  }
}

export interface LoadingChevronProps extends Omit<
  ComponentProps<'svg'>,
  'children'
> {
  /** Morphs the chevron into a spinning ring while true. */
  loading?: boolean
}

/** A dropdown chevron whose arms bend into a spinning ring while loading, and back. */
export function LoadingChevron({
  loading = false,
  className,
  ...rest
}: LoadingChevronProps) {
  const pathRef = useRef<SVGPathElement>(null)
  const rotation = useRef<Rotation | null>(null)
  const held = useHeldLoading(loading)

  useLayoutEffect(() => {
    const path = pathRef.current
    if (!path) return
    rotation.current ??= new Rotation(path)
    if (held) rotation.current.start()
    else rotation.current.stop()
  }, [held])

  useEffect(() => () => rotation.current?.dispose(), [])

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      data-loading={held || undefined}
      className={cx(styles['root'], className)}
      {...rest}
    >
      <path
        ref={pathRef}
        className={styles['path']}
        d={CHEVRON}
        style={held ? RING_STYLE : undefined}
      />
    </svg>
  )
}
