import type { BetterAuthClientPlugin } from 'better-auth/client'

// Despite the name this builds a nanostores atom, it is not a React hook.
import { useAuthQuery as createAuthQueryAtom } from 'better-auth/client'
import { atom } from 'nanostores'

export interface AccountRow {
  id: string
  providerId: string
}

const REAUTHENTICATE_PATH = '/reauthenticate'
const SET_PASSWORD_PATH = '/set-password'
const LIST_ACCOUNTS_PATH = '/list-accounts'

/** Paths that change which accounts are linked, so the shared list refetches. */
const ACCOUNT_MUTATIONS = new Set(['/unlink-account', '/link-social'])

export const reauthenticateClient = () => {
  const $listAccounts = atom<unknown>()
  return {
    id: 'reauthenticate',
    getActions: ($fetch, $store) => ({
      reauthenticate: (body: { password: string }) =>
        $fetch<{ status: boolean }>(REAUTHENTICATE_PATH, {
          method: 'POST',
          body,
        }),
      // Custom actions bypass the path proxy that runs `atomListeners`, so the
      // shared account list is refreshed here instead.
      setAccountPassword: async (body: { newPassword: string }) => {
        const result = await $fetch<{ status: boolean }>(SET_PASSWORD_PATH, {
          method: 'POST',
          body,
        })
        if (!result.error) $store.notify('$listAccounts')
        return result
      },
      /** Re-reads the session after a sign-in that happened outside this client, e.g. in a popup. */
      refreshSession: () => {
        $store.notify('$sessionSignal')
      },
    }),
    getAtoms: ($fetch) => ({
      listAccounts: createAuthQueryAtom<AccountRow[]>(
        $listAccounts,
        LIST_ACCOUNTS_PATH,
        $fetch,
        { method: 'GET' },
      ),
      $listAccounts,
    }),
    atomListeners: [
      {
        matcher: (path) => path === REAUTHENTICATE_PATH,
        signal: '$sessionSignal',
      },
      {
        matcher: (path) => ACCOUNT_MUTATIONS.has(path),
        signal: '$listAccounts',
      },
    ],
  } satisfies BetterAuthClientPlugin
}
