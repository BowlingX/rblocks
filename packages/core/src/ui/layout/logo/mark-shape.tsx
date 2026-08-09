'use client'

import { useId } from 'react'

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
            d="M-3.7 80.3 L80.3 -3.7"
            stroke="#000"
            strokeWidth="15.2"
            strokeLinecap="round"
          />
        </mask>
      )}
      <g
        fill={fill ?? 'currentColor'}
        mask={variant === 'cut' ? `url(#${maskId})` : undefined}
      >
        <rect x="15" y="8" width="32.7" height="84" rx="11.7" />
        <rect x="15" y="8" width="70" height="32.7" rx="11.7" />
      </g>
    </>
  )
}
