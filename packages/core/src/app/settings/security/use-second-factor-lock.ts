'use client'

import { useAuthClient, useSession } from '#app/auth/client.jsx'
import { usePublicLoginOptions } from '#app/auth/sso/use-public-login-options.js'

/**
 * Whether the site requires this account to keep a second factor, and whether
 * it is down to its last one.
 */
export function useSecondFactorLock() {
  const { data: session } = useSession()
  const authClient = useAuthClient()
  const { data: passkeys } = authClient.useListPasskeys()
  const { passkeySignInEnabled } = usePublicLoginOptions()

  const enforced = Boolean(session?.secondFactorEnforced)
  const factors =
    (session?.user.twoFactorEnabled ? 1 : 0) +
    (passkeySignInEnabled ? (passkeys?.length ?? 0) : 0)

  return { enforced, lastFactor: enforced && factors <= 1 }
}
