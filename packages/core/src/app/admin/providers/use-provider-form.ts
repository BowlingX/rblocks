'use client'

import { useCallback, useMemo } from 'react'

import type { IdentityProviderRowFragment } from '#gql/graphql.js'

import { useDialogSubject } from '#ui/dialog'

type FormTarget = { provider: IdentityProviderRowFragment | null }

/** Which provider the form dialog edits, or that it creates a new one. */
export function useProviderForm() {
  const dialog = useDialogSubject<FormTarget>()
  const { show, close, onOpenChangeComplete } = dialog
  const openCreate = useCallback(() => show({ provider: null }), [show])
  const openEdit = useCallback(
    (provider: IdentityProviderRowFragment) => show({ provider }),
    [show],
  )
  return useMemo(
    () => ({
      open: dialog.open,
      editing: dialog.subject?.provider ?? null,
      openCreate,
      openEdit,
      close,
      onOpenChangeComplete,
    }),
    [
      dialog.open,
      dialog.subject,
      openCreate,
      openEdit,
      close,
      onOpenChangeComplete,
    ],
  )
}
