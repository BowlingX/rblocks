import type { BetterAuthClientPlugin } from 'better-auth/client'

const REAUTHENTICATE_PATH = '/reauthenticate'

export const reauthenticateClient = () =>
  ({
    id: 'reauthenticate',
    getActions: ($fetch) => ({
      reauthenticate: (body: { password: string }) =>
        $fetch<{ status: boolean }>(REAUTHENTICATE_PATH, {
          method: 'POST',
          body,
        }),
    }),
    atomListeners: [
      {
        matcher: (path) => path === REAUTHENTICATE_PATH,
        signal: '$sessionSignal',
      },
    ],
  }) satisfies BetterAuthClientPlugin
