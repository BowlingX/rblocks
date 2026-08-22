'use client'

import { memo, useRef, useState } from 'react'

import { cva, cx } from 'cva'

import type {
  NodeOverlayAction,
  SpacingKnobBinding,
} from '../../canvas-controls/types.js'
import type { OverlayRect } from '../../store.js'

import { rectToStyle } from '../rect-style.js'
import { useOverlayGesturePassthrough } from '../use-overlay-gesture-passthrough.js'
import { shouldShowKnobs } from './knob-geometry.js'
import styles from './selection-overlay.module.css'
import { SelectionToolbar } from './selection-toolbar.js'
import { SpacingKnob } from './spacing-knob.js'
import { useToolbarPlacement } from './use-toolbar-placement.js'

const selectionRoot = cva({
  base: cx(styles['root'], styles['variantSelection']),
  variants: {
    isSymbol: { true: styles['isSymbol'], false: '' },
    isDragging: { true: styles['isDragging'], false: '' },
    hidden: { true: styles['isHidden'], false: '' },
  },
})

export interface SelectionOverlayProps {
  rect: OverlayRect
  iframeId: string
  isSymbol?: boolean
  isDragging?: boolean
  hidden?: boolean
  onSelectParent?: () => void
  actions: NodeOverlayAction[]
  knobs: SpacingKnobBinding[]
  nodeLabel?: string
}

export const SelectionOverlay = memo(function SelectionOverlay({
  rect,
  iframeId,
  isSymbol = false,
  isDragging = false,
  hidden = false,
  onSelectParent,
  actions,
  knobs,
  nodeLabel,
}: SelectionOverlayProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [activeKnob, setActiveKnob] = useState<string | null>(null)
  const placement = useToolbarPlacement(rect, actions, Boolean(onSelectParent))
  const showKnobs =
    (shouldShowKnobs(rect) || activeKnob !== null) && !isDragging

  useOverlayGesturePassthrough(rootRef, activeKnob === null)

  return (
    <div
      ref={rootRef}
      className={selectionRoot({ isSymbol, isDragging, hidden })}
      style={rectToStyle(rect)}
      data-canvas-overlay="true"
    >
      <div
        className={cx(
          styles['toolbarAnchor'],
          placement.flipInside && styles['toolbarAnchorInside'],
          placement.anchorLeft && styles['toolbarAnchorLeft'],
          isDragging && styles['controlsHidden'],
        )}
        style={placement.style}
      >
        <SelectionToolbar
          actions={actions}
          onSelectParent={onSelectParent}
          nodeLabel={nodeLabel}
        />
      </div>
      {showKnobs &&
        knobs.map((knob) => (
          <SpacingKnob
            key={knob.key}
            knob={knob}
            iframeId={iframeId}
            onActiveChange={setActiveKnob}
          />
        ))}
    </div>
  )
})
