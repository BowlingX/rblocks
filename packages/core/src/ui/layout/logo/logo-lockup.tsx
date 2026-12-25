'use client'

import type { Ref } from 'react'

import { cx } from 'cva'

import { LOCKUPS, WORD_SCALE } from '#brand/wordmark.js'

import { Logo } from './logo.js'
import styles from './styles.module.css'

type LockupOrientation = keyof typeof LOCKUPS

interface LogoLockupProps {
  /**
   * Rendered height in pixels; the width follows the lockup's proportions. The
   * words need at least 28 (`horizontal`) or 57 (`stacked`); below, use `Logo`.
   */
  height?: number
  /** `horizontal` is the default lockup; `stacked` is for square placements. */
  orientation?: LockupOrientation
  /** Accessible name. Omit to render the lockup as decorative. */
  title?: string
  /** Overrides the scheme's logo mark colour, e.g. `currentColor` for a single-colour lockup. */
  color?: string
  /** Additional class name */
  className?: string
  ref?: Ref<SVGSVGElement>
}

/** The mark composed with the words "reactive blocks", which take the surrounding text colour. */
function LogoLockup({
  height = 28,
  orientation = 'horizontal',
  title,
  color,
  className,
  ref,
}: LogoLockupProps) {
  const { width, height: viewHeight, mark, words } = LOCKUPS[orientation]

  return (
    <svg
      ref={ref}
      width={(height * width) / viewHeight}
      height={height}
      viewBox={`0 0 ${width} ${viewHeight}`}
      fill="none"
      role={title ? 'img' : 'presentation'}
      aria-hidden={title ? undefined : true}
      className={cx(styles['root'], className)}
    >
      {title && <title>{title}</title>}
      <g transform={`translate(${mark.x} ${mark.y})`}>
        <Logo size={100} color={color} />
      </g>
      {words.map(({ d, x, y }) => (
        <path
          key={d}
          d={d}
          fill="currentColor"
          transform={`translate(${x} ${y}) scale(${WORD_SCALE})`}
        />
      ))}
    </svg>
  )
}

export { LogoLockup, type LogoLockupProps, type LockupOrientation }
