import type { Faker } from '@faker-js/faker'
import type { RoleName } from '@rblocks/backend/lib/permissions'

import { scopesForPermissions } from '@rblocks/core/auth-actions'

import type { Api } from '#api.js'

import { asActor, type SeedActor } from '#db.js'
import { graphql } from '#gql/gql.js'

const InviteUser = graphql(`
  mutation SeedInviteUser($input: InvitationInput!) {
    inviteUser(input: $input) {
      user {
        rowId
      }
    }
  }
`)

const MCP_CLIENT_ID = 'seed-content-assistant'

export const SEED_EMAIL_DOMAIN = 'adonis-hotels.example'

/** Invites people as `inviter` would from the admin UI; `offset` keeps emails unique across calls. */
export async function inviteUsers(
  api: Api,
  inviter: SeedActor,
  roles: readonly RoleName[],
  faker: Faker,
  offset = 0,
) {
  const run = api.as(inviter)
  const users: SeedActor[] = []
  for (const [index, role] of roles.entries()) {
    const firstName = faker.person.firstName()
    const lastName = faker.person.lastName()
    const email = faker.internet
      .email({
        firstName,
        lastName: `${lastName}${offset + index}`,
        provider: SEED_EMAIL_DOMAIN,
      })
      .toLowerCase()
    const name = `${firstName} ${lastName}`
    const { inviteUser } = await run(InviteUser, {
      input: { email, name, role },
    })
    users.push({
      userId: inviteUser!.user!.rowId,
      email,
      name,
      role,
      clientId: null,
    })
  }
  return users
}

/** Invited users sign in through the identity provider: an account, a session and some passkeys. */
export async function signIn(users: readonly SeedActor[], faker: Faker) {
  const rows = users.map((user) => ({
    id: user.userId,
    subject: faker.string.alphanumeric(24),
    token: faker.string.alphanumeric(32),
    agent: faker.internet.userAgent(),
    ip: faker.internet.ipv4(),
    passkey: faker.datatype.boolean(0.2),
  }))
  await asActor(users[0]!, (client) =>
    client.query(
      `with u as (
         select * from jsonb_to_recordset($1::jsonb)
           as u(id text, subject text, token text, agent text, ip text, passkey boolean)
       ), accounts as (
         insert into app_auth.account (id, "accountId", "providerId", "userId", "updatedAt")
         select id || '-sso', subject, $2, id, now() from u
       ), sessions as (
         insert into app_auth.session (id, token, "userId", "expiresAt", "updatedAt", "ipAddress", "userAgent")
         select token, token, id, now() + interval '7 days', now(), ip, agent from u
       )
       insert into app_auth.passkey (id, name, "publicKey", "userId", "credentialID", counter, "deviceType", "backedUp", "createdAt")
       select id || '-passkey', 'Laptop', 'seed', id, subject, 0, 'multiDevice', true, now()
       from u where passkey`,
      [JSON.stringify(rows), process.env['FIXTURES_SSO_PROVIDER_ID']],
    ),
  )
}

/**
 * A self-registered MCP connector some users consented to; writes made through it carry its id.
 * Registration and consent run through better-auth's OAuth endpoints, which GraphQL does not cover.
 */
export async function createMcpClient(
  owner: SeedActor,
  consenting: readonly SeedActor[],
) {
  const scopes = [
    'openid',
    ...scopesForPermissions([
      'content_read',
      'content_write',
      'document_publish',
      'asset_read',
      'asset_write',
    ]),
  ]
  await asActor(owner, async (client) => {
    await client.query(
      `insert into app_auth."oauthClient"
         (id, "clientId", name, "redirectUris", "grantTypes", "responseTypes",
          "tokenEndpointAuthMethod", scopes, "userId")
       values ($1, $1, 'Content Assistant', $2::jsonb, '["authorization_code","refresh_token"]'::jsonb,
               '["code"]'::jsonb, 'none', $3::jsonb, $4)`,
      [
        MCP_CLIENT_ID,
        JSON.stringify(['http://localhost:6274/callback']),
        JSON.stringify(scopes),
        owner.userId,
      ],
    )
    await client.query(
      `insert into app_auth."oauthConsent" (id, "clientId", "userId", scopes)
       select 'consent-' || u.id, $1, u.id, $2::jsonb
       from unnest($3::text[]) as u(id)`,
      [MCP_CLIENT_ID, JSON.stringify(scopes), consenting.map((u) => u.userId)],
    )
  })
  return MCP_CLIENT_ID
}
