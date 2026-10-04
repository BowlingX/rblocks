import type { ReactNode } from 'react'

import { cx } from 'cva'

interface EyebrowProps {
  children: ReactNode
  /** Centers the label between two gold rules. */
  centered?: boolean
  labelClassName?: string
}

export function Eyebrow({ children, centered, labelClassName }: EyebrowProps) {
  return (
    <div
      className={cx(
        'flex items-center',
        centered && 'justify-center',
        'gap-3.5',
      )}
    >
      <span className="h-px w-9 bg-gold" />
      <span
        className={cx(
          'text-xs font-semibold tracking-[0.26em] text-gold',
          labelClassName,
        )}
      >
        {children}
      </span>
      {centered && <span className="h-px w-9 bg-gold" />}
    </div>
  )
}
