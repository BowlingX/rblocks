import { parseEnv } from 'znv'
import * as z from 'zod'

import { config } from '#config.js'
import {
  createResourceServerClient,
  linkConfiguredResources,
} from '#lib/oauth-clients/create-client.js'
import { ensureNativeAppClient } from '#lib/oauth-clients/ensure-client.js'
import { PROVISIONED_METADATA } from '#lib/oauth-clients/schema.js'
import { HOST_APP_CLIENT_SCOPES } from '#lib/oauth-scopes.js'
import { hashClientSecret } from '#lib/oauth-secret.js'
import { authPool } from '#pg/pool.js'

const fixturesConfig = parseEnv(process.env, {
  FIXTURES_OAUTH_CLIENT_ID: z.string().min(1),
  FIXTURES_OAUTH_CLIENT_SECRET: z.string().min(8),
  FIXTURES_MCP_CLIENT_ID: z.string().min(1).optional(),
  FIXTURES_MCP_CLIENT_SECRET: z.string().min(8).optional(),
})

const hashedSecret = await hashClientSecret(
  fixturesConfig.FIXTURES_OAUTH_CLIENT_SECRET,
)

await authPool.query(
  `insert into app_auth."oauthClient"
     (id, "clientId", "clientSecret", disabled,
      "redirectUris", "grantTypes", "tokenEndpointAuthMethod",
      "responseTypes", scopes, "clientCredentialsScopes", metadata,
      "createdAt", "updatedAt")
   values
     ($1, $1, $2, false,
      $3::jsonb, $4::jsonb, 'client_secret_basic',
      '["code"]'::jsonb, $5::jsonb, $5::jsonb, $6::jsonb,
      now(), now())
   on conflict ("clientId") do update
     set "clientSecret" = excluded."clientSecret",
         disabled = false,
         "grantTypes" = excluded."grantTypes",
         "tokenEndpointAuthMethod" = excluded."tokenEndpointAuthMethod",
         scopes = excluded.scopes,
         "clientCredentialsScopes" = excluded."clientCredentialsScopes",
         metadata = excluded.metadata,
         "updatedAt" = now()`,
  [
    fixturesConfig.FIXTURES_OAUTH_CLIENT_ID,
    hashedSecret,
    JSON.stringify(['http://localhost:3000/oauth/callback']),
    JSON.stringify(['client_credentials']),
    JSON.stringify(HOST_APP_CLIENT_SCOPES),
    JSON.stringify(PROVISIONED_METADATA),
  ],
)

await linkConfiguredResources(authPool, fixturesConfig.FIXTURES_OAUTH_CLIENT_ID)

await ensureNativeAppClient(authPool)

if (
  fixturesConfig.FIXTURES_MCP_CLIENT_ID &&
  fixturesConfig.FIXTURES_MCP_CLIENT_SECRET &&
  config.MCP_RESOURCES.length > 0
) {
  await createResourceServerClient(authPool, {
    clientId: fixturesConfig.FIXTURES_MCP_CLIENT_ID,
    clientSecret: fixturesConfig.FIXTURES_MCP_CLIENT_SECRET,
    replace: true,
  })
}

await authPool.end()
