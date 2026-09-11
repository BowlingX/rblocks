'use client'

import { useCallback } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import { useDialogSubject } from '#ui/dialog'

export interface ConfirmCopy {
  title: MessageDescriptor
  description: MessageDescriptor
  action: MessageDescriptor
  destructive?: boolean
}

/** One confirm dialog shared by several row actions, keyed by the action kind. */
export function useKindConfirm<K extends string, T>(
  copy: Record<K, ConfirmCopy>,
  run: (kind: K, item: T) => Promise<unknown>,
  values?: (item: T) => Record<string, string | null | undefined>,
) {
  const intl = useIntl()
  const confirm = useDialogSubject<{ kind: K; item: T }>()
  const { subject, show, close } = confirm

  const request = useCallback(
    (kind: K) => (item: T) => show({ kind, item }),
    [show],
  )
  const onConfirm = useCallback(async () => {
    if (!subject) return
    await run(subject.kind, subject.item)
    close()
  }, [subject, run, close])

  const current = subject ? copy[subject.kind] : null
  const dialog = {
    open: confirm.open,
    onOpenChange: confirm.onOpenChange,
    onOpenChangeComplete: confirm.onOpenChangeComplete,
    onConfirm,
    title: current
      ? intl.formatMessage(current.title, values?.(subject!.item))
      : '',
    description: current ? intl.formatMessage(current.description) : null,
    confirmLabel: current ? intl.formatMessage(current.action) : undefined,
    variant: current?.destructive
      ? ('destructive' as const)
      : ('default' as const),
  }

  return { request, dialog }
}
