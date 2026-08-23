'use client'

import type { ComponentProps } from 'react'

import { Play } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'

import { messages } from './preview.lang.js'

export interface PreviewPlayButtonProps extends Omit<
  ComponentProps<typeof IconButton>,
  'aria-label' | 'children'
> {
  'aria-label'?: string
}

/** Opens the preview for the current viewport. */
export function PlayButton({
  'aria-label': ariaLabel,
  ...props
}: PreviewPlayButtonProps) {
  const intl = useIntl()
  return (
    <IconButton
      aria-label={ariaLabel ?? intl.formatMessage(messages.play)}
      {...props}
    >
      <Play />
    </IconButton>
  )
}
