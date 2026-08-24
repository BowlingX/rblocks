'use client'

import type { KeyboardEvent } from 'react'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { truncate } from '#ui/shared/truncate.js'
import {
  VIEWPORT_PRESET_BY_ID,
  type ViewportPresetId,
} from '#ui/viewport-presets'

import { PlayButton } from './preview-play-button.js'
import styles from './preview-viewport-info.module.css'
import { messages } from './preview.lang.js'

// Space activates the play button rather than bubbling to hosts that bind
// it globally (the canvas space-pan claims it for other overlay controls).
function stopSpaceKey(event: KeyboardEvent) {
  if (event.key === ' ') event.stopPropagation()
}

export interface PreviewViewportInfoProps {
  presetId: ViewportPresetId
  onPlay?: () => void
  className?: string
}

/**
 * Compact viewport label shown above a canvas frame: play button, preset name
 * and width. Container queries drop the width, then the name, as the frame
 * shrinks on screen.
 */
export function ViewportInfo({
  presetId,
  onPlay,
  className,
}: PreviewViewportInfoProps) {
  const intl = useIntl()
  const preset = VIEWPORT_PRESET_BY_ID[presetId]
  const name = intl.formatMessage(preset.label)

  return (
    <div className={cx(styles['viewportInfo'], className)}>
      <div className={styles['viewportInfoContent']}>
        {onPlay && (
          <PlayButton
            className={styles['viewportInfoPlay']}
            aria-label={intl.formatMessage(messages.playViewport, { name })}
            onClick={onPlay}
            onKeyDown={stopSpaceKey}
            onKeyUp={stopSpaceKey}
          />
        )}
        <span className={truncate()}>{name}</span>
        <span className={styles['viewportInfoWidth']}>{preset.width}</span>
      </div>
    </div>
  )
}
