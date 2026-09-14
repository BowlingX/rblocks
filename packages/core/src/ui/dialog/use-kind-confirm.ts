'use client'

import { useCallback } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import { useDialogSubject } from './use-dialog-subject.js'

export interface ConfirmCopy {
  title: MessageDescriptor
  description?: MessageDescriptor
  action: MessageDescriptor
  destructive?: boolean
}

type ConfirmValues = Record<string, string | null | undefined>

/** A follow-up runs once the confirm dialog finished closing, so a dialog it opens nests correctly. */
export type ConfirmFollowUp = void | (() => void)

/** A confirm dialog for one action; `request(item)` opens it, `run(item)` executes once confirmed. */
export function useConfirmAction<T>(
  copy: ConfirmCopy | ((item: T) => ConfirmCopy),
  run: (item: T) => Promise<ConfirmFollowUp>,
  values?: (item: T) => ConfirmValues,
) {
  const intl = useIntl()
  const {
    subject,
    open,
    show,
    close,
    closeThen,
    onOpenChange,
    onOpenChangeComplete,
  } = useDialogSubject<T>()

  const onConfirm = useCallback(async () => {
    if (subject === null) return
    const followUp = await run(subject)
    if (followUp) closeThen(followUp)
    else close()
  }, [subject, run, close, closeThen])

  const current =
    subject === null ? null : typeof copy === 'function' ? copy(subject) : copy
  const itemValues = subject === null ? undefined : values?.(subject)
  const dialog = {
    open,
    onOpenChange,
    onOpenChangeComplete,
    onConfirm,
    title: current ? intl.formatMessage(current.title, itemValues) : '',
    description: current?.description
      ? intl.formatMessage(current.description, itemValues)
      : null,
    confirmLabel: current ? intl.formatMessage(current.action) : undefined,
    variant: current?.destructive
      ? ('destructive' as const)
      : ('default' as const),
  }

  return { request: show, dialog }
}

interface KindSubject<K, T> {
  kind: K
  item: T
}

/** One confirm dialog shared by several actions, keyed by the action kind. */
export function useKindConfirm<K extends string, T>(
  copy: Record<K, ConfirmCopy>,
  run: (kind: K, item: T) => Promise<ConfirmFollowUp>,
  values?: (item: T) => ConfirmValues,
) {
  const runSubject = useCallback(
    (subject: KindSubject<K, T>) => run(subject.kind, subject.item),
    [run],
  )
  const confirm = useConfirmAction<KindSubject<K, T>>(
    (subject) => copy[subject.kind],
    runSubject,
    values && ((subject) => values(subject.item)),
  )
  const { request: show } = confirm
  const request = useCallback(
    (kind: K) => (item: T) => show({ kind, item }),
    [show],
  )
  return { request, dialog: confirm.dialog }
}
