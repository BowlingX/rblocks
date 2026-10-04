'use client'

import { useCallback, useState } from 'react'

import { useIntl } from 'react-intl'

import { useOptionalToast } from '#ui/toast/use-toast.js'
import { useTimeout } from '#utils/use-timeout.js'

import { messages } from './copy-button.lang.js'

const COPIED_MS = 1500

export function useCopyToClipboard(value: string | (() => string)) {
  const intl = useIntl()
  const toast = useOptionalToast()
  const [copied, setCopied] = useState(false)
  const { schedule } = useTimeout()

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(
        typeof value === 'function' ? value() : value,
      )
    } catch {
      toast?.add({
        title: intl.formatMessage(messages.copyFailed),
        type: 'error',
      })
      return
    }
    setCopied(true)
    schedule(() => setCopied(false), COPIED_MS)
  }, [intl, schedule, toast, value])

  return { copied, copy }
}
