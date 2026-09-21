'use client'

import { type CSSProperties, memo, useMemo } from 'react'

import { cx } from 'cva'

import type { Anchor } from '#cms/assets/anchor.js'

import { ANCHORS, anchorPoint } from '#cms/assets/anchor.js'

import type { ImageTransform, Rotation } from './image-transform.js'
import type { CropDragKind, useCropDrag } from './use-crop-drag.js'

import { CenterGuides } from './center-guides.js'
import {
  anchorSourceToDisplay,
  anchorsForControl,
  focalPointInCrop,
} from './image-transform.js'
import styles from './styles.module.css'

type DragHandlers = ReturnType<typeof useCropDrag>['handlers']

const HANDLE_STYLES = Object.fromEntries(
  ANCHORS.map((anchor) => [
    anchor,
    {
      left: `${anchorPoint(anchor).x * 100}%`,
      top: `${anchorPoint(anchor).y * 100}%`,
    },
  ]),
) as Record<Anchor, CSSProperties>

interface CropOverlayProps {
  value: ImageTransform
  handlers: DragHandlers
  dragKind: CropDragKind | null
  showGuides: boolean
  showFocalPoint: boolean
  /** Name of the keyboard control that currently has focus, if any. */
  focusedControl: string | null
}

export function CropOverlay({
  value,
  handlers,
  dragKind,
  showGuides,
  showFocalPoint,
  focusedControl,
}: CropOverlayProps) {
  const { crop, focalPoint } = value
  const dragging = dragKind === 'move' || dragKind === 'resize'
  const litAnchors = anchorsForControl(focusedControl)
  const focalFocused = focusedControl?.startsWith('focal') ?? false

  const cropStyle = useMemo(
    () =>
      ({
        '--crop-x': crop.x,
        '--crop-y': crop.y,
        '--crop-w': crop.width,
        '--crop-h': crop.height,
      }) as CSSProperties,
    [crop.height, crop.width, crop.x, crop.y],
  )

  const focalStyle = useMemo<CSSProperties>(() => {
    const inCrop = focalPointInCrop(focalPoint, crop)
    return { left: `${inCrop.x * 100}%`, top: `${inCrop.y * 100}%` }
  }, [crop, focalPoint])

  const moveHandlers = handlers('move')
  const focalHandlers = handlers('focal')

  return (
    <>
      <div className={styles['cropLayer']} style={cropStyle}>
        <div className={cx(styles['cropBox'], styles['mask'])} />
        <CenterGuides crop={crop} active={dragging} />
      </div>
      <div
        className={cx(styles['cropBox'], styles['cropRect'])}
        style={cropStyle}
        data-guides={showGuides}
        data-dragging={dragging}
        data-focused={litAnchors.length > 0}
        {...moveHandlers}
      >
        <div className={styles['thirds']} aria-hidden />
        <div
          className={styles['focalMarker']}
          aria-hidden
          data-testid="image-editor-focal"
          data-hidden={!showFocalPoint}
          data-focused={focalFocused}
          style={focalStyle}
          {...focalHandlers}
        />
        {ANCHORS.map((anchor) => (
          <CropHandle
            key={anchor}
            anchor={anchor}
            rotate={value.rotate}
            flipH={value.flipH}
            flipV={value.flipV}
            litAnchors={litAnchors}
            handlers={handlers}
          />
        ))}
      </div>
    </>
  )
}

interface CropHandleProps {
  anchor: Anchor
  rotate: Rotation
  flipH: boolean
  flipV: boolean
  litAnchors: Anchor[]
  handlers: DragHandlers
}

const CropHandle = memo(function CropHandle({
  anchor,
  rotate,
  flipH,
  flipV,
  litAnchors,
  handlers,
}: CropHandleProps) {
  const displayAnchor = anchorSourceToDisplay(anchor, { rotate, flipH, flipV })
  return (
    <div
      className={styles['handle']}
      aria-hidden
      data-display-anchor={displayAnchor}
      data-focused={litAnchors.includes(displayAnchor)}
      style={HANDLE_STYLES[anchor]}
      {...handlers('resize', displayAnchor)}
    />
  )
})
