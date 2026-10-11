'use client'

import { memo, useRef, useState } from 'react'

import { cva, cx } from 'cva'

import type {
  NodeOverlayAction,
  SpacingKnobBinding,
} from '#editor/canvas-controls/types.js'
import type { OverlayRect } from '#editor/store.js'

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
  onAddAfter?: () => void
  actions: NodeOverlayAction[]
  knobs: SpacingKnobBinding[]
  nodeLabel?: string
}

type SelectionToolbarAnchorProps = Pick<
  SelectionOverlayProps,
  'rect' | 'actions' | 'onSelectParent' | 'onAddAfter' | 'nodeLabel'
> & { isDragging: boolean }

function SelectionToolbarAnchor({
  rect,
  actions,
  onSelectParent,
  onAddAfter,
  nodeLabel,
  isDragging,
}: SelectionToolbarAnchorProps) {
  const placement = useToolbarPlacement(
    rect,
    actions,
    Number(Boolean(onSelectParent)) + Number(Boolean(onAddAfter)),
  )
  return (
    <div
      className={cx(
        styles['toolbarAnchor'],
        placement.side === 'inside' && styles['toolbarAnchorInside'],
        placement.side === 'below' && styles['toolbarAnchorBelow'],
        placement.anchorLeft && styles['toolbarAnchorLeft'],
        isDragging && styles['controlsHidden'],
      )}
      style={placement.style}
    >
      <SelectionToolbar
        actions={actions}
        onSelectParent={onSelectParent}
        onAddAfter={onAddAfter}
        nodeLabel={nodeLabel}
      />
    </div>
  )
}

export const SelectionOverlay = memo(function SelectionOverlay({
  rect,
  iframeId,
  isSymbol = false,
  isDragging = false,
  hidden = false,
  onSelectParent,
  onAddAfter,
  actions,
  knobs,
  nodeLabel,
}: SelectionOverlayProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [activeKnob, setActiveKnob] = useState<string | null>(null)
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
      <SelectionToolbarAnchor
        rect={rect}
        actions={actions}
        onSelectParent={onSelectParent}
        onAddAfter={onAddAfter}
        nodeLabel={nodeLabel}
        isDragging={isDragging}
      />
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
