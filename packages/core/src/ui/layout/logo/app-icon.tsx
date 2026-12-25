/*!
 * Copyright (c) David Heidrich.
 * The reactive blocks logo is not part of this package's open source license (MPL-2.0).
 * It may be used and redistributed unmodified as part of rblocks.
 */

import type { Ref } from 'react'

import { cx } from 'cva'

import { BRAND_LIME_400 } from '#brand'

import { MarkShape } from './mark-shape.js'
import styles from './styles.module.css'

const TILE_RADIUS = 22
const MARK_SCALE = 0.56
const MARK_INSET = (100 - 100 * MARK_SCALE) / 2

interface AppIconProps {
  /** Rendered edge length in pixels. */
  size?: number
  /** Tile fill. Defaults to Ink 900. */
  background?: string
  /** Mark fill. Defaults to Lime 400. */
  color?: string
  /** Accessible name. Omit to render the icon as decorative. */
  title?: string
  /** Additional class name */
  className?: string
  ref?: Ref<SVGSVGElement>
}

/** The rblocks app icon: the mark on a rounded tile, lime on ink by default. */
function AppIcon({
  size = 512,
  background = '#0B0B0D',
  color = BRAND_LIME_400,
  title,
  className,
  ref,
}: AppIconProps) {
  return (
    <svg
      ref={ref}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      role={title ? 'img' : 'presentation'}
      aria-hidden={title ? undefined : true}
      className={cx(styles['root'], className)}
    >
      {title && <title>{title}</title>}
      <rect width="100" height="100" rx={TILE_RADIUS} fill={background} />
      <g
        transform={`translate(${MARK_INSET} ${MARK_INSET}) scale(${MARK_SCALE})`}
      >
        <MarkShape variant="cut" fill={color} />
      </g>
    </svg>
  )
}

export { AppIcon, type AppIconProps }
