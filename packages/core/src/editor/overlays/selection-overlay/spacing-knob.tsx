'use client'

import { memo, useCallback, useState, useSyncExternalStore } from 'react'

import { cx } from 'cva'

import type { SpacingKnobBinding } from '#editor/canvas-controls/types.js'
import type { KnobPlacement, KnobSide } from '#schema'

import { Badge } from '#ui/badge'

import { getSpacingRegionStyle, isVerticalSide } from './knob-geometry.js'
import styles from './selection-overlay.module.css'
import { useKnobDrag } from './use-knob-drag.js'

const POSITION_CLASSES: Record<KnobSide, Record<KnobPlacement, string>> = {
  top: {
    inside: styles['knobTopInside']!,
    outside: styles['knobTopOutside']!,
  },
  bottom: {
    inside: styles['knobBottomInside']!,
    outside: styles['knobBottomOutside']!,
  },
  left: {
    inside: styles['knobLeftInside']!,
    outside: styles['knobLeftOutside']!,
  },
  right: {
    inside: styles['knobRightInside']!,
    outside: styles['knobRightOutside']!,
  },
}

const BADGE_CLASSES: Record<KnobSide, string> = {
  top: styles['knobBadgeTop']!,
  bottom: styles['knobBadgeBottom']!,
  left: styles['knobBadgeLeft']!,
  right: styles['knobBadgeRight']!,
}

export interface SpacingKnobProps {
  knob: SpacingKnobBinding
  iframeId: string
  onActiveChange: (key: string | null) => void
}

export const SpacingKnob = memo(function SpacingKnob({
  knob,
  iframeId,
  onActiveChange,
}: SpacingKnobProps) {
  const liveValue = useSyncExternalStore(knob.subscribe, knob.read, knob.read)
  const { value, isDragging, dragScale, handlers } = useKnobDrag({
    knob,
    liveValue,
    iframeId,
    onActiveChange,
  })
  const [focused, setFocused] = useState(false)
  const onFocus = useCallback(() => setFocused(true), [])
  const onBlur = useCallback(() => setFocused(false), [])
  const vertical = isVerticalSide(knob.side)
  const regionStyle = isDragging
    ? getSpacingRegionStyle(knob.side, knob.placement, value * dragScale)
    : null

  return (
    <>
      {regionStyle && (
        <div className={styles['spacingRegion']} style={regionStyle} />
      )}
      {/* oxlint-disable jsx-a11y/prefer-tag-over-role */}
      <div
        role="slider"
        tabIndex={0}
        aria-label={knob.label}
        aria-valuenow={value}
        aria-valuemin={knob.min ?? 0}
        aria-valuemax={knob.max}
        aria-orientation={vertical ? 'vertical' : 'horizontal'}
        className={cx(
          styles['knob'],
          vertical ? styles['knobVertical'] : styles['knobHorizontal'],
          POSITION_CLASSES[knob.side][knob.placement],
          isDragging && styles['knobActive'],
        )}
        onFocus={onFocus}
        onBlur={onBlur}
        {...handlers}
      />
      {/* oxlint-enable jsx-a11y/prefer-tag-over-role */}
      {(isDragging || focused) && (
        <Badge
          variant="info"
          className={cx(styles['knobBadge'], BADGE_CLASSES[knob.side])}
        >
          {knob.formatLabel(value)}
        </Badge>
      )}
    </>
  )
})
