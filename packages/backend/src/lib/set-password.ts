import type { BetterAuthPlugin } from 'better-auth'

import {
  createAuthEndpoint,
  freshSessionMiddleware,
  setPassword as setPasswordEndpoint,
} from 'better-auth/api'
import * as z from 'zod'

export const SET_PASSWORD_PATH = '/set-password'

/**
 * better-auth's own `setPassword` is server-only, so accounts that sign in through
 * an identity provider have no way to add one. A fresh session stands in for the
 * current password they do not have; the rules themselves stay better-auth's.
 */
export const setPassword = () =>
  ({
    id: 'set-password',
    endpoints: {
      setAccountPassword: createAuthEndpoint(
        SET_PASSWORD_PATH,
        {
          method: 'POST',
          body: z.object({ newPassword: z.string() }),
          use: [freshSessionMiddleware],
          metadata: {
            openapi: {
              summary: 'Set a first password for the current user',
              description:
                'Adds a password to an account that has none, so it can also sign in with email and password. Refused when the account already has one.',
            },
          },
        },
        (ctx) =>
          setPasswordEndpoint({
            ...ctx,
            asResponse: false,
            headers: ctx.headers,
          }),
      ),
    },
    rateLimit: [
      {
        pathMatcher: (path: string) => path === SET_PASSWORD_PATH,
        window: 60,
        max: 5,
      },
    ],
  }) satisfies BetterAuthPlugin
