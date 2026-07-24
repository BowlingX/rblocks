'use client'

import { memo, useCallback, useState } from 'react'

import { cva, cx } from 'cva'

import type {
  NodeOverlayAction,
  SpacingKnobBinding,
} from '../../canvas-controls/types.js'
import type { OverlayRect } from '../../store.js'

import { nudgeLayout } from '../../iframe-observer.js'
import { rectToStyle } from '../rect-style.js'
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
  },
})

export interface SelectionOverlayProps {
  rect: OverlayRect
  iframeId: string
  isSymbol?: boolean
  isDragging?: boolean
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
  onSelectParent,
  actions,
  knobs,
  nodeLabel,
}: SelectionOverlayProps) {
  const [activeKnob, setActiveKnob] = useState<string | null>(null)
  const onNudge = useCallback(() => nudgeLayout(iframeId), [iframeId])
  const placement = useToolbarPlacement(rect, actions, Boolean(onSelectParent))
  const showKnobs =
    (shouldShowKnobs(rect) || activeKnob !== null) && !isDragging

  return (
    <div
      className={selectionRoot({ isSymbol, isDragging })}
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
            rect={rect}
            onActiveChange={setActiveKnob}
            onNudge={onNudge}
          />
        ))}
    </div>
  )
})
