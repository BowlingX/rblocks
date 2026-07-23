import type { CSSProperties, MouseEvent } from 'react'

import { cx } from 'cva'

import styles from './slider.module.css'

interface SliderDotProps {
  index: number
  active: boolean
  autoplay: boolean
  fillStyle: CSSProperties
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
}

function DotFill({
  autoplay,
  fillStyle,
}: {
  autoplay: boolean
  fillStyle: CSSProperties
}) {
  return (
    <span
      style={autoplay ? fillStyle : undefined}
      className={cx(
        'absolute inset-0 origin-left bg-gold',
        autoplay && styles['progress'],
      )}
    />
  )
}

export function SliderDot({
  index,
  active,
  autoplay,
  fillStyle,
  onClick,
}: SliderDotProps) {
  return (
    <button
      type="button"
      data-index={index}
      onClick={onClick}
      aria-label={`Go to slide ${index + 1}`}
      className="py-2.5"
    >
      <span
        className={cx(
          'relative block h-0.5 overflow-hidden transition-all duration-500',
          active ? 'w-11 bg-sand/25' : 'w-5 bg-sand/40',
        )}
      >
        {active ? <DotFill autoplay={autoplay} fillStyle={fillStyle} /> : null}
      </span>
    </button>
  )
}
