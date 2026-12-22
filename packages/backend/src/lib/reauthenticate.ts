import type { BetterAuthPlugin } from 'better-auth'

import { createAuthEndpoint, sessionMiddleware } from 'better-auth/api'
import { setSessionCookie } from 'better-auth/cookies'
import * as z from 'zod'

const REAUTHENTICATE_PATH = '/reauthenticate'

// Freshness is derived from `session.createdAt`, so the session is replaced
// rather than back-dated, rotating the token. createSession keeps the
// `createdAt` of the session it copies unless told otherwise.
export const reauthenticate = () =>
  ({
    id: 'reauthenticate',
    endpoints: {
      reauthenticate: createAuthEndpoint(
        REAUTHENTICATE_PATH,
        {
          method: 'POST',
          body: z.object({ password: z.string() }),
          use: [sessionMiddleware],
        },
        async (ctx) => {
          const { session, user } = ctx.context.session
          await ctx.context.password.checkPassword(user.id, ctx)

          const dontRememberMe = Boolean(
            await ctx.getSignedCookie(
              ctx.context.authCookies.dontRememberToken.name,
              ctx.context.secret,
            ),
          )
          const freshSession = await ctx.context.internalAdapter.createSession(
            user.id,
            dontRememberMe,
            { ...session, createdAt: new Date() },
          )
          await setSessionCookie(ctx, { session: freshSession, user })

          return ctx.json({ status: true })
        },
      ),
    },
    rateLimit: [
      {
        pathMatcher: (path: string) => path === REAUTHENTICATE_PATH,
        window: 60,
        max: 5,
      },
    ],
  }) satisfies BetterAuthPlugin
