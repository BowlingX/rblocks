'use client'

import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'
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
  const client = useApolloClient()

  const toggle = useCallback(
    (provider: IdentityProviderRowFragment) => {
      const enabled = !provider.enabled
      return run(
        () =>
          client.mutate({
            mutation: SetIdentityProviderEnabledMutation,
            variables: { id: provider.rowId, enabled },
          }),
        intl.formatMessage(enabled ? messages.enabled : messages.disabled, {
          name: provider.displayName,
        }),
      )
    },
    [run, client, intl],
  )
  const deleteProvider = useCallback(
    (provider: IdentityProviderRowFragment) =>
      run(
        () =>
          client.mutate({
            mutation: DeleteIdentityProviderMutation,
            variables: { id: provider.rowId },
            refetchQueries: PROVIDER_REFETCH,
          }),
        intl.formatMessage(messages.deleted, { name: provider.displayName }),
      ),
    [run, client, intl],
  )

  return { toggle, deleteProvider }
}
