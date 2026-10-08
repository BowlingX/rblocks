'use client'

import { useQuery } from '@apollo/client/react'

import { useSession } from '#app/auth/client.jsx'

import { AvatarPicker } from './avatar-picker.js'
import { DisplayNameForm } from './display-name-form.js'
import { AvatarUploadConfigQuery } from './operations.js'

/** The signed-in user's picture and display name. */
export function ProfileSection() {
  const { data } = useSession()
  const config = useQuery(AvatarUploadConfigQuery).data?.avatarUploadConfig
  const user = data?.user

  if (!user) return null
  return (
    <>
      {config?.enabled ? (
        <AvatarPicker
          config={config}
          name={user.name}
          image={user.image ?? undefined}
        />
      ) : null}
      <DisplayNameForm key={user.name} name={user.name} />
    </>
  )
}
