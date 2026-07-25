import type { BetterAuthPlugin } from 'better-auth'

import { createAuthEndpoint, sessionMiddleware } from 'better-auth/api'
import { setSessionCookie } from 'better-auth/cookies'
import { z } from 'zod'

const REAUTHENTICATE_PATH = '/reauthenticate'

// Freshness is derived from `session.createdAt`, so the session is replaced rather
// than back-dated: that keeps `createdAt` truthful and rotates the token after a
// successful step-up, the same swap better-auth does when enabling two-factor.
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
          metadata: {
            openapi: {
              summary: 'Re-authenticate the current session',
              description:
                'Verifies the password of the signed-in user and replaces the current session with a fresh one, so endpoints requiring a fresh session can be called again.',
            },
          },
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
            session,
          )
          // Cookie first: a failure here must not leave the browser holding a deleted token
          await setSessionCookie(ctx, { session: freshSession, user })
          await ctx.context.internalAdapter.deleteSession(session.token)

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
