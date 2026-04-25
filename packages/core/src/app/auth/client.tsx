import { PropsWithChildren, createContext, use, useMemo } from 'react'

import { createAuthClient } from 'better-auth/react'

type AuthClientOptions = NonNullable<Parameters<typeof createAuthClient>[0]>

const AuthClientContext = createContext<ReturnType<
  typeof createAuthClient
> | null>(null)

type Props = PropsWithChildren<AuthClientOptions>

// FIXME: The awkward return type casts are currently required
// See https://github.com/better-auth/better-auth/issues/8623
export const useAuthClient = () => {
  const authClient = use(AuthClientContext)
  if (!authClient)
    throw new Error('useSession must be used within an AuthClientProvider')
  return authClient as ReturnType<typeof createAuthClient>
}

export const useSession = () => {
  const authClient = useAuthClient()
  return authClient.useSession() as ReturnType<
    ReturnType<typeof createAuthClient>['useSession']
  >
}

export const AuthClientProvider = ({
  children,
  ...authClientOptions
}: Props) => {
  const authClient = useMemo(
    () =>
      createAuthClient({
        sessionOptions: {
          refetchOnWindowFocus: true,
          refetchWhenOffline: false,
        },
        ...authClientOptions,
      }),
    [authClientOptions],
  )
  return (
    <AuthClientContext.Provider value={authClient}>
      {children}
    </AuthClientContext.Provider>
  )
}
