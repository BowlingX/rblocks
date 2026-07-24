'use client'

import {
  memo,
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'

import { cx } from 'cva'

import type { KnobPlacement, KnobSide } from '#schema'

import { Badge } from '#ui/badge'

import type { SpacingKnobBinding } from '../../canvas-controls/types.js'
import type { OverlayRect } from '../../store.js'

import { getSpacingRegionRect, isVerticalSide } from './knob-geometry.js'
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
  rect: OverlayRect
  onActiveChange: (key: string | null) => void
  onNudge: () => void
}

export const SpacingKnob = memo(function SpacingKnob({
  knob,
  rect,
  onActiveChange,
  onNudge,
}: SpacingKnobProps) {
  const liveValue = useSyncExternalStore(knob.subscribe, knob.read, knob.read)
  const { value, isDragging, dragScale, handlers } = useKnobDrag({
    knob,
    liveValue,
    onActiveChange,
    onNudge,
  })
  const [focused, setFocused] = useState(false)
  const onFocus = useCallback(() => setFocused(true), [])
  const onBlur = useCallback(() => setFocused(false), [])
  const vertical = isVerticalSide(knob.side)
  const regionStyle = useMemo(() => {
    if (!isDragging) return null
    const region = getSpacingRegionRect(
      knob.side,
      knob.placement,
      value * dragScale,
      rect,
    )
    return {
      top: region.top,
      left: region.left,
      width: region.width,
      height: region.height,
    }
  }, [isDragging, knob.side, knob.placement, value, dragScale, rect])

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
