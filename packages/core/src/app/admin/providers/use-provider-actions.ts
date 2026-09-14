'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { IdentityProviderRowFragment } from '#gql/graphql.js'

import { useActionToast } from '#errors/use-action-toast.js'

import {
  AdminIdentityProvidersQuery,
  DeleteIdentityProviderMutation,
  SetIdentityProviderEnabledMutation,
} from '../operations.js'
import { messages } from './providers.lang.js'

export const PROVIDER_REFETCH = [{ query: AdminIdentityProvidersQuery }]

/** Enable, disable and delete providers; refetches the list and toasts the outcome. */
export function useProviderActions() {
  const intl = useIntl()
  const run = useActionToast(messages.failed)
  const [setEnabled] = useMutation(SetIdentityProviderEnabledMutation)
  const [remove] = useMutation(DeleteIdentityProviderMutation, {
    refetchQueries: PROVIDER_REFETCH,
  })

  const toggle = useCallback(
    (provider: IdentityProviderRowFragment) => {
      const enabled = !provider.enabled
      return run(
        () => setEnabled({ variables: { id: provider.rowId, enabled } }),
        intl.formatMessage(enabled ? messages.enabled : messages.disabled, {
          name: provider.displayName,
        }),
      )
    },
    [run, setEnabled, intl],
  )
  const deleteProvider = useCallback(
    (provider: IdentityProviderRowFragment) =>
      run(
        () => remove({ variables: { id: provider.rowId } }),
        intl.formatMessage(messages.deleted, { name: provider.displayName }),
      ),
    [run, remove, intl],
  )

  return { toggle, deleteProvider }
}
