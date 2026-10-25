'use client'

import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { OauthClientRowFragment } from '#gql/graphql.js'

import { useActionToast } from '#errors/use-action-toast.js'
import { useDialogSubject } from '#ui/dialog'

import type { IssuedSecret } from './client-secret-dialog.js'

import {
  AdminOauthClientsQuery,
  DeleteOauthClientMutation,
  RotateClientSecretMutation,
  SetOauthClientDisabledMutation,
} from '../operations.js'
import { messages } from './clients.lang.js'

export const CLIENT_REFETCH = [{ query: AdminOauthClientsQuery }]

export const clientName = (client: OauthClientRowFragment) =>
  client.name || client.clientId

/** Client mutations plus the one-time secret a create or rotate hands back. */
export function useClientActions() {
  const intl = useIntl()
  const run = useActionToast(messages.failed)
  const secretDialog = useDialogSubject<IssuedSecret>()
  const { show: setSecret } = secretDialog
  const apollo = useApolloClient()

  const toggle = useCallback(
    (client: OauthClientRowFragment) => {
      const disabled = !client.disabled
      return run(
        () =>
          apollo.mutate({
            mutation: SetOauthClientDisabledMutation,
            variables: { clientId: client.clientId, disabled },
          }),
        intl.formatMessage(disabled ? messages.disabled : messages.enabled, {
          name: clientName(client),
        }),
      )
    },
    [run, apollo, intl],
  )
  const rotateSecret = useCallback(
    (client: OauthClientRowFragment) =>
      run(
        async () => {
          const result = await apollo.mutate({
            mutation: RotateClientSecretMutation,
            variables: { clientId: client.clientId },
            refetchQueries: CLIENT_REFETCH,
            fetchPolicy: 'no-cache',
          })
          const payload = result.data?.rotateClientSecret
          if (payload) {
            setSecret({
              clientId: client.clientId,
              name: clientName(client),
              clientSecret: payload.clientSecret ?? null,
            })
          }
        },
        intl.formatMessage(messages.secretRotated, {
          name: clientName(client),
        }),
      ),
    [run, apollo, intl, setSecret],
  )
  const deleteClient = useCallback(
    (client: OauthClientRowFragment) =>
      run(
        () =>
          apollo.mutate({
            mutation: DeleteOauthClientMutation,
            variables: { clientId: client.clientId },
            refetchQueries: CLIENT_REFETCH,
          }),
        intl.formatMessage(messages.deleted, { name: clientName(client) }),
      ),
    [run, apollo, intl],
  )

  return {
    secretDialog,
    showSecret: setSecret,
    toggle,
    rotateSecret,
    deleteClient,
  }
}
