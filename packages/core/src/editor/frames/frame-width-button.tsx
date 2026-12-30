'use client'

import { useCallback, useMemo, useRef } from 'react'

import { Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { FrameSize } from '#viewport'

import { Button } from '#ui/button'
import { TooltipIconButton } from '#ui/icon-button'
import { Popover } from '#ui/popover'
import { nameForWidth } from '#ui/viewport-presets'

import { useEditorStore } from '../editor-store-context.js'
import { FrameWidthField } from './frame-width-field.js'
import { messages } from './frames.lang.js'
import styles from './frames.module.css'
import { removeFrame, useStoredFrames } from './stored-frames.js'

function RemoveButton({ id }: { id: string }) {
  const intl = useIntl()
  const isLast = useStoredFrames().length === 1
  const remove = useCallback(() => removeFrame(id), [id])
  if (isLast) return null
  return (
    <TooltipIconButton
      size="sm"
      label={intl.formatMessage(messages.remove)}
      icon={<Trash2 />}
      onClick={remove}
    />
  )
}

/** A frame's width as a button that opens its controls: the width as a number or a device's, and removing it. */
export function FrameWidthButton({ id, width }: FrameSize) {
  const intl = useIntl()
  const inputRef = useRef<HTMLInputElement>(null)
  const name = nameForWidth(intl, width)
  const label = intl.formatMessage(messages.changeWidth, { name })
  const trigger = useMemo(
    () => (
      <Button variant="ghost" size="sm" className={styles['widthButton']} />
    ),
    [],
  )
  const triggerProps = useMemo(() => ({ 'aria-label': label }), [label])
  const popupProps = useMemo(() => ({ initialFocus: inputRef }), [])
  const isCanvasTransforming = useEditorStore((s) => s.isCanvasTransforming)
  return (
    <Popover
      title={name}
      titleAction={<RemoveButton id={id} />}
      renderTrigger={trigger}
      triggerContent={width}
      triggerProps={triggerProps}
      popupProps={popupProps}
      isHidden={isCanvasTransforming}
      tooltip={label}
    >
      <FrameWidthField id={id} width={width} inputRef={inputRef} />
    </Popover>
  )
}
