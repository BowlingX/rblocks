'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { useIntl } from 'react-intl'

import { useOptionalToast } from '#ui/toast/use-toast.js'

import { messages } from './copy-button.lang.js'

const COPIED_MS = 1500

/**
 * Click handler that writes `value` to the clipboard and reports failure as a
 * toast. A function value is resolved on click. `copied` stays true briefly so
 * callers can confirm inline.
 */
export function useCopyToClipboard(value: string | (() => string)) {
  const intl = useIntl()
  const toast = useOptionalToast()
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
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), COPIED_MS)
  }, [intl, toast, value])

  return { copied, copy }
}
