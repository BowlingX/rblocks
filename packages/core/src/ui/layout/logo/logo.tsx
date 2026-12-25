/*!
 * Copyright (c) David Heidrich.
 * The reactive blocks logo is not part of this package's open source license (MPL-2.0).
 * It may be used and redistributed unmodified as part of rblocks.
 */

'use client'

import { type Ref, useMemo } from 'react'

import { cx } from 'cva'

import type { MarkVariant } from './mark-shape.js'

import { MarkShape } from './mark-shape.js'
import styles from './styles.module.css'

interface LogoProps {
  /** Rendered edge length in pixels. */
  size?: number
  /** `cut` is the primary mark; `solid` is the alternate for sizes below 16px. */
  variant?: MarkVariant
  /** Accessible name. Omit to render the mark as decorative. */
  title?: string
  /** Overrides the scheme's logo mark colour, e.g. `currentColor`. */
  color?: string
  /** Additional class name */
  className?: string
  ref?: Ref<SVGSVGElement>
}

function Logo({
  size = 24,
  variant = 'cut',
  title,
  color,
  className,
  ref,
}: LogoProps) {
  const style = useMemo(() => (color ? { color } : undefined), [color])

  return (
    <svg
      ref={ref}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      role={title ? 'img' : 'presentation'}
      aria-hidden={title ? undefined : true}
      className={cx(styles['root'], styles['mark'], className)}
      style={style}
    >
      {title && <title>{title}</title>}
      <MarkShape variant={variant} />
    </svg>
  )
}

export { Logo, type LogoProps }
