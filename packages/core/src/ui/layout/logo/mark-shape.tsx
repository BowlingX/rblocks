/*!
 * Copyright (c) David Heidrich.
 * The reactive blocks logo is not part of this package's open source license (MPL-2.0).
 * It may be used and redistributed unmodified as part of rblocks.
 */

'use client'

import { useId } from 'react'

import { MARK_CUT, MARK_RECTS } from '#brand/geometry.js'

export type MarkVariant = 'cut' | 'solid'

interface MarkShapeProps {
  variant: MarkVariant
  fill?: string
}

export function MarkShape({ variant, fill }: MarkShapeProps) {
  const maskId = `rblocks-mark-${useId()}`

  return (
    <>
      {variant === 'cut' && (
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="100"
          height="100"
        >
          <rect width="100" height="100" fill="#fff" />
          <path
            d={MARK_CUT.d}
            stroke="#000"
            strokeWidth={MARK_CUT.strokeWidth}
            strokeLinecap="round"
          />
        </mask>
      )}
      <g
        fill={fill ?? 'currentColor'}
        mask={variant === 'cut' ? `url(#${maskId})` : undefined}
      >
        {MARK_RECTS.map((rect) => (
          <rect key={rect.width} {...rect} />
        ))}
      </g>
    </>
  )
}
