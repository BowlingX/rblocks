'use client'

import { Check, Copy } from 'lucide-react'
import { useIntl } from 'react-intl'

import { TooltipIconButton } from '#ui/icon-button'

import { messages } from './copy-button.lang.js'
import { useCopyToClipboard } from './use-copy-to-clipboard.js'

export interface CopyButtonProps {
  value: string
  /** Accessible name; defaults to "Copy". */
  label?: string
}

/** Copies `value` to the clipboard and briefly confirms with a check icon. */
export function CopyButton({ value, label }: CopyButtonProps) {
  const intl = useIntl()
  const { copied, copy } = useCopyToClipboard(value)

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
