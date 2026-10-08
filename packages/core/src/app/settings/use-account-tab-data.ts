'use client'

import { useListPasskeys } from '#app/auth/client.jsx'
import { usePublicLoginOptions } from '#app/auth/sso/use-public-login-options.js'
import { useLinkedAccounts } from '#app/auth/use-linked-accounts.js'
import { useSettledOnce } from '#ui/shared/use-settled-once.js'

import { useProfileData } from './profile/use-profile-data.js'

/** Account tab data; `ready` latches once every request has answered. */
export function useAccountTabData() {
  const { ready: loginOptionsReady, ...loginOptions } = usePublicLoginOptions()
  const passkeys = useListPasskeys()
  const linkedAccounts = useLinkedAccounts()
  const profile = useProfileData()
  const ready = useSettledOnce(
    loginOptionsReady &&
      !passkeys.isPending &&
      linkedAccounts.ready &&
      profile.ready,
  )
  return { ...loginOptions, passkeyCount: passkeys.data?.length ?? null, ready }
}
