import type { BetterAuthClientPlugin } from 'better-auth/client'

import { atom } from 'nanostores'

/** Flags the page as leaving once an auth response carries the `{ redirect, url }` better-auth's redirect plugin follows. */
export const redirectingClient = () => {
  const $redirecting = atom(false)
  return {
    id: 'redirecting',
    getActions: () => ({ $redirecting }),
    fetchPlugins: [
      {
        id: 'redirecting',
        name: 'redirecting',
        hooks: {
          onSuccess: ({ data }) => {
            if (data?.redirect && data.url) $redirecting.set(true)
          },
        },
      },
    ],
  } satisfies BetterAuthClientPlugin
}
