'use client'

import { useCallback, useMemo } from 'react'

import type { IdentityProviderRowFragment } from '#gql/graphql.js'

import { useDialogSubject } from '#ui/dialog'

/** Which provider the form dialog edits; `null` while it creates a new one. */
export function useProviderForm() {
  const dialog = useDialogSubject<IdentityProviderRowFragment | null>()
  const { show } = dialog
  const openCreate = useCallback(() => show(null), [show])
  return useMemo(
    () => ({ ...dialog, editing: dialog.subject, openCreate, openEdit: show }),
    [dialog, openCreate, show],
  )
}
