'use client'

import { AvatarPicker } from './avatar-picker.js'
import { DisplayNameForm } from './display-name-form.js'
import { useProfileData } from './use-profile-data.js'

/** The signed-in user's picture and display name. */
export function ProfileSection() {
  const { user, config } = useProfileData()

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
