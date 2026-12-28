'use client'

import { useCallback, useMemo } from 'react'

import { Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { Popover } from '#ui/popover'
import { VIEWPORT_PRESET_BY_ID, VIEWPORT_PRESETS } from '#ui/viewport-presets'
import {
  COMMON_VIEWPORT_WIDTHS,
  type FrameSize,
  viewportForWidth,
} from '#viewport'

import { FrameWidthField } from './frame-width-field.js'
import { messages } from './frames.lang.js'
import styles from './frames.module.css'
import { removeFrame, resizeFrame, useStoredFrames } from './stored-frames.js'

function CommonWidth({
  id,
  width,
  isPicked,
}: FrameSize & { isPicked: boolean }) {
  const intl = useIntl()
  const pick = useCallback(() => resizeFrame(id, width), [id, width])
  return (
    <Button
      size="sm"
      variant={isPicked ? 'primary' : 'secondary'}
      aria-label={intl.formatMessage(messages.pixels, { width })}
      aria-pressed={isPicked}
      onClick={pick}
    >
      {width}
    </Button>
  )
}

function FrameControls({ id, width }: FrameSize) {
  const intl = useIntl()
  const isLast = useStoredFrames().length === 1
  const remove = useCallback(() => removeFrame(id), [id])
  return (
    <div className={styles['controls']}>
      <FrameWidthField id={id} width={width} />
      <div className={styles['commonWidths']}>
        {VIEWPORT_PRESETS.map(({ id: viewport, icon: Icon }) => (
          <div key={viewport} className={styles['commonRow']}>
            <Icon className={styles['icon']} aria-hidden="true" />
            {COMMON_VIEWPORT_WIDTHS[viewport].map((common) => (
              <CommonWidth
                key={common}
                id={id}
                width={common}
                isPicked={common === width}
              />
            ))}
          </div>
        ))}
      </div>
      {!isLast && (
        <Button
          size="sm"
          variant="ghost"
          startIcon={<Trash2 />}
          onClick={remove}
        >
          {intl.formatMessage(messages.remove)}
        </Button>
      )}
    </div>
  )
}

/** A frame's width as a button that opens its controls: the number, the common widths and removing it. */
export function FrameWidthButton({ id, width }: FrameSize) {
  const intl = useIntl()
  const name = intl.formatMessage(
    VIEWPORT_PRESET_BY_ID[viewportForWidth(width)].label,
  )
  const label = intl.formatMessage(messages.changeWidth, { name })
  const trigger = useMemo(
    () => (
      <Button variant="ghost" size="sm" className={styles['widthButton']} />
    ),
    [],
  )
  const triggerProps = useMemo(() => ({ 'aria-label': label }), [label])
  return (
    <Popover
      title={name}
      renderTrigger={trigger}
      triggerContent={width}
      triggerProps={triggerProps}
      tooltip={label}
    >
      <FrameControls id={id} width={width} />
    </Popover>
  )
}
