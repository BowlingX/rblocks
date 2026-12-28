'use client'

import { type TransitionStartFunction, useCallback, useTransition } from 'react'

import type { ApolloClient } from '@apollo/client'

import { useApolloClient } from '@apollo/client/react'
import { type MessageDescriptor, useIntl } from 'react-intl'

import { useAuthClient } from '#app/auth/client.jsx'
import { resolveAssetMime } from '#cms/assets'
import { useActionToast } from '#errors/use-action-toast.js'

import {
  CreateAvatarUploadMutation,
  FinalizeAvatarUploadMutation,
  RemoveAvatarMutation,
} from './operations.js'
import { messages } from './profile.lang.js'

async function putFile(
  target: { method: string; url: string; headers: unknown },
  file: File,
) {
  const response = await fetch(target.url, {
    method: target.method,
    headers: target.headers as Record<string, string>,
    body: file,
  })
  if (!response.ok) throw new Error(response.statusText)
}

async function uploadAvatar(client: ApolloClient, file: File) {
  const { data } = await client.mutate({
    mutation: CreateAvatarUploadMutation,
    variables: {
      input: {
        contentType: resolveAssetMime(file.type, file.name),
        sizeBytes: String(file.size),
      },
    },
  })
  const target = data!.createAvatarUpload!
  await putFile(target, file)
  await client.mutate({
    mutation: FinalizeAvatarUploadMutation,
    variables: { userAssetId: target.userAssetId },
  })
}

/** Uploads and removes the signed-in user's profile picture, toasting the outcome. */
export function useAvatarActions() {
  const intl = useIntl()
  const authClient = useAuthClient()
  const run = useActionToast(messages.pictureFailed)
  const [uploading, startUpload] = useTransition()
  const [removing, startRemove] = useTransition()
  const client = useApolloClient()

  const change = useCallback(
    (
      start: TransitionStartFunction,
      action: () => Promise<unknown>,
      done: MessageDescriptor,
    ) =>
      start(() =>
        run(async () => {
          await action()
          authClient.refreshSession()
        }, intl.formatMessage(done)),
      ),
    [run, intl, authClient],
  )

  const upload = useCallback(
    (file: File) =>
      change(
        startUpload,
        () => uploadAvatar(client, file),
        messages.pictureUpdated,
      ),
    [change, client],
  )

  const remove = useCallback(
    () =>
      change(
        startRemove,
        () => client.mutate({ mutation: RemoveAvatarMutation }),
        messages.pictureRemoved,
      ),
    [change, client],
  )

  return { upload, remove, uploading, pending: uploading || removing }
}
