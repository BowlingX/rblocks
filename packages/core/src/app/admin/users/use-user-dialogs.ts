'use client'

import { useCallback, useMemo } from 'react'

import type { ManagedUserRowFragment } from '#gql/graphql.js'

import { useDialogSubject } from '#ui/dialog'

type UserDialog =
  | { kind: 'invite' }
  | { kind: 'role' | 'ban'; user: ManagedUserRowFragment }

/** Which of the users section's dialogs is open, and for whom. */
export function useUserDialogs() {
  const dialog = useDialogSubject<UserDialog>()
  const { subject, open, show, close, onOpenChangeComplete } = dialog
  const openInvite = useCallback(() => show({ kind: 'invite' }), [show])
  const openFor = useCallback(
    (kind: 'role' | 'ban') => (user: ManagedUserRowFragment) =>
      show({ kind, user }),
    [show],
  )
  return useMemo(
    () => ({
      kind: subject?.kind ?? null,
      user: subject && subject.kind !== 'invite' ? subject.user : null,
      open,
      close,
      onOpenChangeComplete,
      openInvite,
      openRole: openFor('role'),
      openBan: openFor('ban'),
    }),
    [subject, open, close, onOpenChangeComplete, openInvite, openFor],
  )
}
