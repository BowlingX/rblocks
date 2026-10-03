import type { BetterAuthPlugin } from 'better-auth'

import {
  getOAuthProviderApi,
  type OAuthOptions,
  type Scope,
} from '@better-auth/oauth-provider'
import { OAUTH_CLIENT_SCOPES_PATH } from '@rblocks/core/auth-actions'
import { createAuthEndpoint, sessionMiddleware } from 'better-auth/api'
import * as z from 'zod'

export const clientScopes = (providerOptions: OAuthOptions<Scope[]>) =>
  ({
    id: 'clientScopes',
    endpoints: {
      clientScopes: createAuthEndpoint(
        OAUTH_CLIENT_SCOPES_PATH,
        {
          method: 'GET',
          query: z.object({ client_id: z.string() }),
          use: [sessionMiddleware],
          metadata: {
            openapi: {
              summary: 'Scopes an OAuth client may be granted',
              description:
                'The scopes the client may be granted, so the consent screen can offer more than it requested. Empty for an unknown or disabled client.',
            },
          },
        },
        async (ctx) => {
          const client = await getOAuthProviderApi(
            ctx,
            providerOptions,
          ).getClient(ctx.query.client_id)
          const scopes =
            client && !client.disabled
              ? (client.scopes ?? providerOptions.scopes ?? [])
              : []
          return ctx.json({ scopes })
        },
      ),
    },
  }) satisfies BetterAuthPlugin
