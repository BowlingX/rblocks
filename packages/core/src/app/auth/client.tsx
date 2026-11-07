import { PropsWithChildren, createContext, use, useMemo, useState } from 'react'

import { oauthProviderClient } from '@better-auth/oauth-provider/client'
import { passkeyClient } from '@better-auth/passkey/client'
import {
  inferAdditionalFields,
  jwtClient,
  twoFactorClient,
} from 'better-auth/client/plugins'
import { createAuthClient, useStore } from 'better-auth/react'

import type { Permission } from '#gql/graphql.js'

import { useSettledOnce } from '#ui/shared/use-settled-once.js'

import { reauthenticateClient } from './reauthenticate-client.js'
import { redirectingClient } from './redirecting-client.js'

const userFieldsSchema = {
  user: {
    locale: { type: 'string', required: false },
    timezone: { type: 'string', required: false },
    theme: { type: 'string', required: false },
    colorScheme: { type: 'string', required: false },
    role: { type: 'string', required: false },
  },
} as const

type AuthClientOptions = Omit<
  NonNullable<Parameters<typeof createAuthClient>[0]>,
  'plugins'
>

type FetchImpl = NonNullable<
  NonNullable<AuthClientOptions['fetchOptions']>['customFetchImpl']
>

function resolveNetworkErrors(fetchImpl?: FetchImpl): FetchImpl {
  return async (input, init) => {
    try {
      return await (fetchImpl ?? globalThis.fetch)(input, init)
    } catch (error) {
      if (init?.signal?.aborted) throw error
      return Response.json({ code: 'NETWORK_ERROR' }, { status: 503 })
    }
  }
}

export type AppAuthClient = ReturnType<
  typeof createAuthClient<{
    plugins: [
      ReturnType<typeof passkeyClient>,
      ReturnType<typeof twoFactorClient>,
      ReturnType<typeof inferAdditionalFields<never, typeof userFieldsSchema>>,
      ReturnType<typeof reauthenticateClient>,
      ReturnType<typeof oauthProviderClient>,
      ReturnType<typeof jwtClient>,
      ReturnType<typeof redirectingClient>,
    ]
  }>
>

const createAppAuthClient = (authClientOptions: AuthClientOptions = {}) =>
  createAuthClient({
    sessionOptions: {
      refetchOnWindowFocus: true,
      refetchWhenOffline: false,
    },
    ...authClientOptions,
    fetchOptions: {
      ...authClientOptions.fetchOptions,
      customFetchImpl: resolveNetworkErrors(
        authClientOptions.fetchOptions?.customFetchImpl,
      ),
    },
    plugins: [
      passkeyClient(),
      twoFactorClient(),
      inferAdditionalFields(userFieldsSchema),
      reauthenticateClient(),
      oauthProviderClient(),
      jwtClient(),
      redirectingClient(),
    ],
  })

type SessionResult = ReturnType<AppAuthClient['useSession']>

type SessionWithPermissions = Omit<SessionResult, 'data'> & {
  data:
    | (NonNullable<SessionResult['data']> & {
        permissions: Permission[]
        /** Enforcement blocks this account until it enrols a second factor. */
        secondFactorRequired?: boolean
        /** The site requires this account to keep a second factor. */
        secondFactorEnforced?: boolean
      })
    | null
}

const AuthClientContext = createContext<AppAuthClient | null>(null)

type Props = PropsWithChildren<AuthClientOptions>

export const useOptionalAuthClient = () => use(AuthClientContext)

export const useAuthClient = () => {
  const authClient = useOptionalAuthClient()
  if (!authClient)
    throw new Error('useSession must be used within an AuthClientProvider')
  return authClient
}

export const useSession = () => {
  const authClient = useAuthClient()
  // oxlint-disable-next-line react/hooks -- authClient is a stable context instance
  const session = authClient.useSession() as SessionWithPermissions
  /** True during the first session fetch only */
  const isInitialPending = !useSettledOnce(!session.isPending)
  return useMemo(
    () => ({ ...session, isInitialPending }),
    [session, isInitialPending],
  )
}

export const useListPasskeys = () => {
  const authClient = useAuthClient()
  // oxlint-disable-next-line react/hooks -- authClient is a stable context instance
  return authClient.useListPasskeys()
}

export const useListSessions = () => {
  const authClient = useAuthClient()
  // oxlint-disable-next-line react/hooks -- authClient is a stable context instance
  return authClient.useListSessions()
}

/** True once an auth response sends this page to another URL. */
export const useRedirecting = () => useStore(useAuthClient().$redirecting)

/** Provides one auth client per mount; its options are read once, so remount (e.g. with a `key`) to change them. */
export const AuthClientProvider = ({
  children,
  ...authClientOptions
}: Props) => {
  const [authClient] = useState(() => createAppAuthClient(authClientOptions))
  return <AuthClientContext value={authClient}>{children}</AuthClientContext>
}
