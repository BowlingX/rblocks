'use client'

import { useCallback, useEffect, useRef } from 'react'

import { type IntlShape, type MessageDescriptor, useIntl } from 'react-intl'

import { useDialogSubject } from './use-dialog-subject.js'

export interface ConfirmCopy {
  title: MessageDescriptor
  description?: MessageDescriptor
  action: MessageDescriptor
  destructive?: boolean
}

type ConfirmValues = Record<string, string | null | undefined>

/** A follow-up runs once the confirm dialog finished closing, so a dialog it opens nests correctly. The confirm leaves focus to it, so return one only to open a dialog or close the one around the confirm. */
export type ConfirmFollowUp = void | (() => void)

interface ConfirmSubject<T> {
  item: T
  copy: ConfirmCopy
  values: ConfirmValues | undefined
}

function confirmText(intl: IntlShape, subject: ConfirmSubject<unknown> | null) {
  return {
    title: subject
      ? intl.formatMessage(subject.copy.title, subject.values)
      : '',
    description: subject?.copy.description
      ? intl.formatMessage(subject.copy.description, subject.values)
      : null,
    confirmLabel: subject ? intl.formatMessage(subject.copy.action) : undefined,
    variant: subject?.copy.destructive
      ? ('destructive' as const)
      : ('default' as const),
  }
}

/**
 * A confirm dialog for one action; `request(item)` opens it, `run(item)`
 * executes once confirmed. Copy and values are resolved when the dialog opens,
 * so the popup keeps its text while it animates out after the action removed
 * the item from the cache.
 */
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
    finalFocus,
  } = useDialogSubject<ConfirmSubject<T>>()

  const resolveRef = useRef({ copy, values })
  useEffect(() => {
    resolveRef.current = { copy, values }
  }, [copy, values])

  const request = useCallback(
    (item: T) => {
      const { copy: resolveCopy, values: resolveValues } = resolveRef.current
      show({
        item,
        copy:
          typeof resolveCopy === 'function' ? resolveCopy(item) : resolveCopy,
        values: resolveValues?.(item),
      })
    },
    [show],
  )

  const onConfirm = useCallback(async () => {
    if (subject === null) return
    const followUp = await run(subject.item)
    if (followUp) closeThen(followUp)
    else close()
  }, [subject, run, close, closeThen])

  const dialog = {
    open,
    onOpenChange,
    onOpenChangeComplete,
    finalFocus,
    onConfirm,
    ...confirmText(intl, subject),
  }

  return { request, dialog, subject: subject?.item ?? null }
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
