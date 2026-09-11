'use client'

import { useCallback, useMemo } from 'react'

import type { ManagedUserRowFragment } from '#gql/graphql.js'

import { useDialogSubject } from '#ui/dialog'

type UserDialogKind = 'invite' | 'role' | 'ban'

interface UserDialog {
  kind: UserDialogKind
  user: ManagedUserRowFragment | null
}

/** Which of the users section's dialogs is open, and for whom. */
export function useUserDialogs() {
  const dialog = useDialogSubject<UserDialog>()
  const { subject, open, show, close, onOpenChangeComplete } = dialog
  const openInvite = useCallback(
    () => show({ kind: 'invite', user: null }),
    [show],
  )
  const openFor = useCallback(
    (kind: 'role' | 'ban') => (user: ManagedUserRowFragment) =>
      show({ kind, user }),
    [show],
  )
  const isOpen = useCallback(
    (kind: UserDialogKind) => open && subject?.kind === kind,
    [open, subject],
  )
  const userFor = useCallback(
    (kind: UserDialogKind) => (subject?.kind === kind ? subject.user : null),
    [subject],
  )
  return useMemo(
    () => ({
      isOpen,
      userFor,
      close,
      onOpenChangeComplete,
      openInvite,
      openRole: openFor('role'),
      openBan: openFor('ban'),
    }),
    [isOpen, userFor, close, onOpenChangeComplete, openInvite, openFor],
  )
}
