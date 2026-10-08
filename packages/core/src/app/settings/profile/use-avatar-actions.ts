'use client'

import { useCallback, useTransition } from 'react'

import { useMutation } from '@apollo/client/react'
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

/** Uploads and removes the signed-in user's profile picture, toasting the outcome. */
export function useAvatarActions() {
  const intl = useIntl()
  const authClient = useAuthClient()
  const run = useActionToast(messages.pictureFailed)
  const [pending, startTransition] = useTransition()
  const [createUpload] = useMutation(CreateAvatarUploadMutation)
  const [finalizeUpload] = useMutation(FinalizeAvatarUploadMutation)
  const [removeAvatar] = useMutation(RemoveAvatarMutation)

  const change = useCallback(
    (action: () => Promise<unknown>, done: MessageDescriptor) =>
      startTransition(() =>
        run(async () => {
          await action()
          authClient.refreshSession()
        }, intl.formatMessage(done)),
      ),
    [run, intl, authClient],
  )

  const upload = useCallback(
    (file: File) =>
      change(async () => {
        const { data } = await createUpload({
          variables: {
            input: {
              contentType: resolveAssetMime(file.type, file.name),
              sizeBytes: String(file.size),
            },
          },
        })
        const target = data!.createAvatarUpload!
        await putFile(target, file)
        await finalizeUpload({
          variables: { userAssetId: target.userAssetId },
        })
      }, messages.pictureUpdated),
    [change, createUpload, finalizeUpload],
  )

  const remove = useCallback(
    () => change(() => removeAvatar(), messages.pictureRemoved),
    [change, removeAvatar],
  )

  return { upload, remove, pending }
}
