'use client'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import type { AspectPresetId } from './aspect-presets.js'
import type { ImageTransform, PixelSize } from './image-transform.js'

import { ASPECT_PRESET_IDS, fallbackPreset } from './aspect-presets.js'
import { ImageEditorControls } from './image-editor-controls.js'
import { ImageEditorToolbar } from './image-editor-toolbar.js'
import { messages } from './image-editor.lang.js'
import { ImageStage } from './image-stage.js'
import styles from './styles.module.css'
import { DEFAULT_MIN_CROP_SIZE, useImageEditor } from './use-image-editor.js'

export interface ImageEditorProps {
  /** Image URL to edit; a downscaled preview is enough and preferred. */
  src: string
  /** Alternative text for the edited image. */
  alt?: string
  /** Low-resolution data URL painted behind the image while it loads. */
  placeholderSrc?: string
  /** Intrinsic pixel size of the full-resolution source. */
  intrinsicSize: PixelSize
  /** Current transform; the component is fully controlled. */
  value: ImageTransform
  /** Fires on every change, at most once per animation frame while dragging. */
  onValueChange?: (value: ImageTransform) => void
  /** Fires once when an interaction settles; the undo or persist boundary. */
  onValueCommit?: (value: ImageTransform) => void
  /** Aspect presets offered in the toolbar. */
  aspectPresets?: readonly AspectPresetId[]
  /** Preset selected on mount; defaults to `free`, else the first offered preset. */
  defaultAspectPreset?: AspectPresetId
  /** Hides the focal point marker and its controls. */
  hideFocalPoint?: boolean
  /** Draws the rule-of-thirds guides even when not dragging. */
  defaultGuides?: boolean
  /** Smallest crop edge in source pixels. Defaults to 24. */
  minCropSize?: number
  /** Forces animation off; defaults to the viewer's reduced-motion setting. */
  reducedMotion?: boolean
  disabled?: boolean
  /** Additional class name */
  className?: string
}

/** Crop, rotate, flip and focal-point editor for a single image. */
export function ImageEditor({
  src,
  alt,
  placeholderSrc,
  intrinsicSize,
  value,
  onValueChange,
  onValueCommit,
  aspectPresets = ASPECT_PRESET_IDS,
  defaultAspectPreset = fallbackPreset(aspectPresets),
  hideFocalPoint,
  defaultGuides = false,
  minCropSize = DEFAULT_MIN_CROP_SIZE,
  reducedMotion,
  disabled,
  className,
}: ImageEditorProps) {
  const intl = useIntl()
  const editor = useImageEditor({
    intrinsicSize,
    value,
    onValueChange,
    onValueCommit,
    presets: aspectPresets,
    defaultPreset: defaultAspectPreset,
    defaultGuides,
    minCropSize,
    hideFocalPoint,
    disabled,
  })

  return (
    <div
      className={cx(styles['root'], className)}
      data-reduced-motion={reducedMotion}
      data-disabled={disabled}
      aria-label={intl.formatMessage(messages.editorLabel)}
    >
      <ImageEditorToolbar
        presets={aspectPresets}
        preset={editor.preset}
        onPresetChange={editor.actions.selectPreset}
        onRotate={editor.actions.rotate}
        onFlip={editor.actions.flip}
        onReset={editor.actions.reset}
        guides={editor.guides}
        onGuidesChange={editor.setGuides}
        focalMode={editor.live.focalMode}
        onFocalModeChange={editor.actions.setFocalMode}
        disabled={disabled}
      />
      <ImageStage
        src={src}
        alt={alt}
        placeholderSrc={placeholderSrc}
        intrinsicSize={intrinsicSize}
        value={editor.live}
        rotatorRef={editor.rotatorRef}
        drag={editor.drag}
        showGuides={editor.guides}
        showFocalPoint={editor.showFocalPoint}
        focusedControl={editor.focusedControl}
      />
      <ImageEditorControls
        value={editor.live}
        frame={editor.frame}
        ratio={editor.ratio}
        minSize={minCropSize}
        showFocalPoint={editor.showFocalPoint}
        onEdit={editor.actions.emit}
        onFocusChange={editor.setFocusedControl}
        disabled={disabled}
      />
    </div>
  )
}
