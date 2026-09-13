'use client'

import type { ReactNode } from 'react'

import { Check, Copy } from 'lucide-react'
import { FormattedMessage } from 'react-intl'

import { Button, type ButtonProps } from '#ui/button'

import { messages } from './copy-button.lang.js'
import { useCopyToClipboard } from './use-copy-to-clipboard.js'

export interface CopyTextButtonProps extends Omit<
  ButtonProps,
  'onClick' | 'startIcon' | 'value'
> {
  /** A function defers building the string until the click. */
  value: string | (() => string)
  /** Shown until a copy succeeds, then briefly replaced by "Copied". */
  children: ReactNode
}

/** Labelled copy button for bulk values, where an icon-only button reads as unlabelled. */
export function CopyTextButton({
  value,
  children,
  ...rest
}: CopyTextButtonProps) {
  const { copied, copy } = useCopyToClipboard(value)

  return (
    <Button
      type="button"
      {...rest}
      startIcon={copied ? <Check /> : <Copy />}
      onClick={copy}
    >
      {copied ? <FormattedMessage {...messages.copied} /> : children}
    </Button>
  )
}
