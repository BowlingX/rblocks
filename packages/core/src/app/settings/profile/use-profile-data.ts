'use client'

import { useQuery } from '@apollo/client/react'

import { useSession } from '#app/auth/client.jsx'

import { AvatarUploadConfigQuery } from './operations.js'

/** Session user and avatar upload config for the profile section. */
export function useProfileData() {
  const { data, isInitialPending } = useSession()
  const { data: configData, loading } = useQuery(AvatarUploadConfigQuery)
  return {
    ready: !isInitialPending && !loading,
    user: data?.user,
    config: configData?.avatarUploadConfig,
  }
}
