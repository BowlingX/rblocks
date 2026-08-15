'use client'

import { memo, useCallback } from 'react'

import {
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
} from 'lucide-react'
import { useIntl } from 'react-intl'

import { Toolbar } from '#ui/toolbar'

import { messages } from './image-editor.lang.js'
import { ToolbarAction } from './toolbar-controls.js'

interface OrientationActionsProps {
  onRotate: (direction: 1 | -1) => void
  onFlip: (axis: 'x' | 'y') => void
  disabled?: boolean
}

export const OrientationActions = memo(function OrientationActions({
  onRotate,
  onFlip,
  disabled,
}: OrientationActionsProps) {
  const intl = useIntl()
  const rotateLeft = useCallback(() => onRotate(-1), [onRotate])
  const rotateRight = useCallback(() => onRotate(1), [onRotate])
  const flipX = useCallback(() => onFlip('x'), [onFlip])
  const flipY = useCallback(() => onFlip('y'), [onFlip])

  return (
    <>
      <ToolbarAction
        label={intl.formatMessage(messages.rotateLeft)}
        icon={<RotateCcw />}
        onClick={rotateLeft}
        disabled={disabled}
      />
      <ToolbarAction
        label={intl.formatMessage(messages.rotateRight)}
        icon={<RotateCw />}
        onClick={rotateRight}
        disabled={disabled}
      />

      <Toolbar.Separator />

      <ToolbarAction
        label={intl.formatMessage(messages.flipHorizontal)}
        icon={<FlipHorizontal2 />}
        onClick={flipX}
        disabled={disabled}
      />
      <ToolbarAction
        label={intl.formatMessage(messages.flipVertical)}
        icon={<FlipVertical2 />}
        onClick={flipY}
        disabled={disabled}
      />
    </>
  )
})
