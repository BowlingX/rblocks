import {
  PropsWithChildren,
  createContext,
  use,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { passkeyClient } from '@better-auth/passkey/client'
import {
  inferAdditionalFields,
  twoFactorClient,
} from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

import type { Permission } from '#gql/graphql.js'

const userFieldsSchema = {
  user: {
    locale: { type: 'string', required: false },
    timezone: { type: 'string', required: false },
  },
} as const

type AuthClientOptions = NonNullable<Parameters<typeof createAuthClient>[0]>

type AppAuthClient = ReturnType<
  typeof createAuthClient<{
    plugins: [
      ReturnType<typeof passkeyClient>,
      ReturnType<typeof twoFactorClient>,
      ReturnType<typeof inferAdditionalFields<never, typeof userFieldsSchema>>,
    ]
  }>
>

const createAppAuthClient = ({
  plugins,
  ...authClientOptions
}: AuthClientOptions = {}): AppAuthClient =>
  createAuthClient({
    sessionOptions: {
      refetchOnWindowFocus: true,
      refetchWhenOffline: false,
    },
    ...authClientOptions,
    plugins: [
      passkeyClient(),
      twoFactorClient(),
      inferAdditionalFields(userFieldsSchema),
      ...(plugins ?? []),
    ],
  })

type SessionResult = ReturnType<AppAuthClient['useSession']>

type SessionWithPermissions = Omit<SessionResult, 'data'> & {
  data:
    | (NonNullable<SessionResult['data']> & {
        permissions: Permission[]
      })
    | null
}

const AuthClientContext = createContext<AppAuthClient | null>(null)

type Props = PropsWithChildren<AuthClientOptions>

// FIXME: The awkward return type casts are currently required
// See https://github.com/better-auth/better-auth/issues/8623
export const useAuthClient = () => {
  const authClient = use(AuthClientContext)
  if (!authClient)
    throw new Error('useSession must be used within an AuthClientProvider')
  return authClient as AppAuthClient
}

export const useSession = () => {
  const authClient = useAuthClient()
  const session = authClient.useSession() as SessionWithPermissions
  const [settledOnce, setSettledOnce] = useState(!session.isPending)

  useEffect(() => {
    if (!session.isPending) setSettledOnce(true)
  }, [session.isPending])

  /** Pending and never resolved — true only during the very first session fetch, not on revalidations */
  const isInitialPending = session.isPending && !settledOnce
  return useMemo(
    () => ({ ...session, isInitialPending }),
    [session, isInitialPending],
  )
}

export const AuthClientProvider = ({
  children,
  ...authClientOptions
}: Props) => {
  const authClient = useMemo(
    () => createAppAuthClient(authClientOptions),
    [authClientOptions],
  )
  return (
    <AuthClientContext.Provider value={authClient}>
      {children}
    </AuthClientContext.Provider>
  )
}
