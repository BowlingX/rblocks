'use client'

import { useEffect } from 'react'

import { useIntl } from 'react-intl'

import { Shortcut } from '#ui/kbd'
import { shortcuts } from '#ui/shortcuts'
import { useOptionalToast } from '#ui/toast'

import { useNodeClipboardStore } from './node-clipboard-store.js'
import { messages } from './node-clipboard.lang.js'

const TOAST_ID = 'node-clipboard'
const PASTE_KEYS = <Shortcut keys={shortcuts.paste.keys} />

const clearClipboard = () => useNodeClipboardStore.getState().clear()

/** Shows the node clipboard's entry in a sticky toast. */
export function NodeClipboardToast() {
  const intl = useIntl()
  const toast = useOptionalToast()
  const entry = useNodeClipboardStore((state) => state.entry)
  const persisted = useNodeClipboardStore((state) => state.persisted)

  useEffect(() => () => toast?.close(TOAST_ID), [toast])

  useEffect(() => {
    if (!toast) return
    if (!entry) {
      toast.close(TOAST_ID)
      return
    }
    toast.add({
      id: TOAST_ID,
      title: intl.formatMessage(entry.cut ? messages.cut : messages.copied, {
        name: entry.label,
      }),
      description: persisted
        ? intl.formatMessage(messages.ready, {
            count: entry.count,
            keys: PASTE_KEYS,
          })
        : intl.formatMessage(messages.notKept, { keys: PASTE_KEYS }),
      timeout: 0,
      actionProps: {
        children: intl.formatMessage(messages.clear),
        onClick: clearClipboard,
      },
    })
  }, [toast, intl, entry, persisted])

  return null
}
