'use client'

import { useCallback } from 'react'

import { Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import { AddFrameButton } from '#editor/frames/add-frame-button.jsx'
import { FrameWidthField } from '#editor/frames/frame-width-field.jsx'
import {
  removeFrame,
  resetFrames,
  useStoredFrames,
} from '#editor/frames/stored-frames.js'
import { Button } from '#ui/button'
import { IconButton } from '#ui/icon-button'
import { WithTooltip } from '#ui/tooltip'
import { VIEWPORT_PRESET_BY_ID } from '#ui/viewport-presets'
import { DEFAULT_FRAMES, type FrameSize, viewportForWidth } from '#viewport'

import list from '../settings-item-list.module.css'
import { messages } from './frame-list.lang.js'
import styles from './frame-list.module.css'

function RemoveFrameButton({ id, name }: { id: string; name: string }) {
  const intl = useIntl()
  const remove = useCallback(() => removeFrame(id), [id])
  const label = intl.formatMessage(messages.removeViewport, { name })
  return (
    <WithTooltip
      label={label}
      render={
        <IconButton aria-label={label} onClick={remove}>
          <Trash2 />
        </IconButton>
      }
    />
  )
}

function FrameItem({ id, width, isLast }: FrameSize & { isLast: boolean }) {
  const intl = useIntl()
  const { icon: Icon, label } = VIEWPORT_PRESET_BY_ID[viewportForWidth(width)]
  const name = intl.formatMessage(label)
  return (
    <li className={list['item']}>
      <Icon size={16} aria-hidden="true" />
      <span className={list['itemLabel']}>{name}</span>
      <FrameWidthField id={id} width={width} />
      {!isLast && <RemoveFrameButton id={id} name={name} />}
    </li>
  )
}

/** The canvas's frames with their widths, to change outside the canvas. */
export function FrameList() {
  const intl = useIntl()
  const frames = useStoredFrames()
  const isDefault = JSON.stringify(frames) === JSON.stringify(DEFAULT_FRAMES)
  return (
    <>
      <ul className={list['itemList']}>
        {frames.map((frame) => (
          <FrameItem key={frame.id} {...frame} isLast={frames.length === 1} />
        ))}
      </ul>
      <div className={styles['actions']}>
        <AddFrameButton />
        {!isDefault && (
          <Button size="sm" variant="ghost" onClick={resetFrames}>
            {intl.formatMessage(messages.reset)}
          </Button>
        )}
      </div>
    </>
  )
}
