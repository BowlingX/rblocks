/*!
 * Copyright (c) David Heidrich.
 * The reactive blocks logo is not part of this package's open source license (MPL-2.0).
 * It may be used and redistributed unmodified as part of rblocks.
 */

'use client'

import { type Ref, useMemo } from 'react'

import { cx } from 'cva'

import { LOGO } from '#brand/wordmark.js'

import styles from './styles.module.css'

interface LogoLockupProps {
  /**
   * Rendered height in pixels; the width follows the logo's proportions. The
   * words need at least 32; below, use `Logo`.
   */
  height?: number
  /** Accessible name. Omit to render the logo as decorative. */
  title?: string
  /** Overrides the scheme's logo mark colour in "blocks", e.g. `currentColor` for a single-colour logo. */
  color?: string
  /** Additional class name */
  className?: string
  ref?: Ref<SVGSVGElement>
}

/** The full logo: "reactive" in the surrounding text colour, with the mark as its r, above "blocks". */
function LogoLockup({
  height = 32,
  title,
  color,
  className,
  ref,
}: LogoLockupProps) {
  const style = useMemo(() => (color ? { color } : undefined), [color])

  return (
    <svg
      ref={ref}
      width={(height * LOGO.width) / LOGO.height}
      height={height}
      viewBox={`0 0 ${LOGO.width} ${LOGO.height}`}
      fill="none"
      role={title ? 'img' : 'presentation'}
      aria-hidden={title ? undefined : true}
      className={cx(styles['root'], className)}
    >
      {title && <title>{title}</title>}
      <path d={LOGO.reactive} fill="currentColor" />
      <path
        d={LOGO.blocks}
        fill="currentColor"
        className={styles['mark']}
        style={style}
      />
    </svg>
  )
}

export { LogoLockup, type LogoLockupProps }
