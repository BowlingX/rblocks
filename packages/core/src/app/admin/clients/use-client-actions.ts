'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { OauthClientRowFragment } from '#gql/graphql.js'

import { useDialogSubject } from '#ui/dialog'

import type { IssuedSecret } from './client-secret-dialog.js'

import {
  AdminOauthClientsQuery,
  DeleteOauthClientMutation,
  RotateClientSecretMutation,
  SetOauthClientDisabledMutation,
} from '../operations.js'
import { useActionToast } from '../use-action-toast.js'
import { messages } from './clients.lang.js'

export const CLIENT_REFETCH = [{ query: AdminOauthClientsQuery }]

const nameOf = (client: OauthClientRowFragment) =>
  client.name || client.clientId

/** Client mutations plus the one-time secret a create or rotate hands back. */
export function useClientActions() {
  const intl = useIntl()
  const run = useActionToast(messages.failed)
  const secretDialog = useDialogSubject<IssuedSecret>()
  const { show: setSecret } = secretDialog
  const [rotate] = useMutation(RotateClientSecretMutation, {
    refetchQueries: CLIENT_REFETCH,
    fetchPolicy: 'no-cache',
  })
  const [setDisabled] = useMutation(SetOauthClientDisabledMutation)
  const [remove] = useMutation(DeleteOauthClientMutation, {
    refetchQueries: CLIENT_REFETCH,
  })

  const toggle = useCallback(
    (client: OauthClientRowFragment) => {
      const disabled = !client.disabled
      return run(
        () =>
          setDisabled({ variables: { clientId: client.clientId, disabled } }),
        intl.formatMessage(disabled ? messages.disabled : messages.enabled, {
          name: nameOf(client),
        }),
      )
    },
    [run, setDisabled, intl],
  )
  const rotateSecret = useCallback(
    (client: OauthClientRowFragment) =>
      run(
        async () => {
          const result = await rotate({
            variables: { clientId: client.clientId },
          })
          const payload = result.data?.rotateClientSecret
          if (payload) {
            setSecret({
              clientId: client.clientId,
              name: nameOf(client),
              clientSecret: payload.clientSecret,
            })
          }
        },
        intl.formatMessage(messages.secretRotated, { name: nameOf(client) }),
      ),
    [run, rotate, intl, setSecret],
  )
  const deleteClient = useCallback(
    (client: OauthClientRowFragment) =>
      run(
        () => remove({ variables: { clientId: client.clientId } }),
        intl.formatMessage(messages.deleted, { name: nameOf(client) }),
      ),
    [run, remove, intl],
  )

  return {
    secret: secretDialog.subject,
    secretOpen: secretDialog.open,
    setSecret,
    clearSecret: secretDialog.close,
    onSecretClosed: secretDialog.onOpenChangeComplete,
    toggle,
    rotateSecret,
    deleteClient,
  }
}
