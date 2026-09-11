'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { Check, Copy } from 'lucide-react'
import { useIntl } from 'react-intl'

import { TooltipIconButton } from '#ui/icon-button'

import { messages } from './copy-button.lang.js'

const COPIED_MS = 1500

export interface CopyButtonProps {
  value: string
  /** Accessible name; defaults to "Copy". */
  label?: string
}

/** Copies `value` to the clipboard and briefly confirms with a check icon. */
export function CopyButton({ value, label }: CopyButtonProps) {
  const intl = useIntl()
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      return
    }
    setCopied(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), COPIED_MS)
  }, [value])

  return (
    <TooltipIconButton
      label={label ?? intl.formatMessage(messages.copy)}
      tooltip={intl.formatMessage(copied ? messages.copied : messages.copy)}
      icon={copied ? <Check /> : <Copy />}
      size="sm"
      variant="muted"
      onClick={copy}
    />
  )
}
