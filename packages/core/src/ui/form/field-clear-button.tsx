'use client'

import { type MouseEvent, type PointerEvent, useCallback } from 'react'

import { X } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'

import { messages } from './field-clear-button.lang.js'

const stopPointerDown = (e: PointerEvent) => e.stopPropagation()

interface FieldClearButtonProps {
  className: string | undefined
  label?: string
  onClear: (() => void) | undefined
  disabled?: boolean
}

/** Muted clear icon inside a field trigger; its clicks never reach the trigger. */
export function FieldClearButton({
  className,
  label,
  onClear,
  disabled,
}: FieldClearButtonProps) {
  const intl = useIntl()
  const handleClear = useCallback(
    (e: MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      onClear?.()
    },
    [onClear],
  )
  return (
    <IconButton
      className={className}
      aria-label={label ?? intl.formatMessage(messages.clear)}
      tabIndex={-1}
      variant="muted"
      size="sm"
      disabled={disabled}
      onClick={handleClear}
      onPointerDown={stopPointerDown}
    >
      <X />
    </IconButton>
  )
}
