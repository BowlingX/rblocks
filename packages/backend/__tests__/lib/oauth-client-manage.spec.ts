import { SCOPE_BY_PERMISSION } from '@rblocks/core/auth-actions'
import { describe, expect, test } from 'vitest'

import { createClientCredentialsClient } from '#lib/oauth-clients/create-client.js'
import { listOauthClients } from '#lib/oauth-clients/list-clients.js'
import { setOauthClientDisabled } from '#lib/oauth-clients/set-disabled.js'
import { updateOauthClient } from '#lib/oauth-clients/update-client.js'
import { hashClientSecret } from '#lib/oauth-secret.js'

import { requestClientToken } from '../helpers/oauth.js'
import {
  createTestUser,
  getAuthPool,
  getTestApp,
  setup,
  uniqueId,
} from '../helpers/utils.js'

setup()

async function clientAudit(clientId: string) {
  const { rows } = await getAuthPool().query<{
    action: string
    user_id: string | null
    client_id: string | null
    detail: Record<string, unknown>
  }>(
    `select al.action, al.user_id, al.client_id, d.detail
       from app_public.audit_log al
       join app_public.audit_admin_detail d on d.audit_id = al.id
      where d.target_client_id = $1 and al.action = 'OAUTH_CLIENT_UPDATED'
      order by al.id`,
    [clientId],
  )
  return rows
}

describe('updateOauthClient', () => {
  test('audits the change as the given actor, with the client it acted through, and keeps the secret', async () => {
    const { id: userId } = await createTestUser(
      `${uniqueId('client-admin')}@example.com`,
    )
    const created = await createClientCredentialsClient(getAuthPool(), {
      clientId: uniqueId('manage-update'),
    })

    const updated = await updateOauthClient(
      getAuthPool(),
      created.clientId,
      { name: 'Nightly importer', scopes: [SCOPE_BY_PERMISSION.publish_read] },
      { userId, clientId: 'claude-desktop' },
    )
    const fromShell = await updateOauthClient(getAuthPool(), created.clientId, {
      name: 'Importer',
    })

    expect([updated, fromShell]).toEqual([true, true])
    expect(await clientAudit(created.clientId)).toEqual([
      {
        action: 'OAUTH_CLIENT_UPDATED',
        user_id: userId,
        client_id: 'claude-desktop',
        detail: {},
      },
      {
        action: 'OAUTH_CLIENT_UPDATED',
        user_id: null,
        client_id: null,
        detail: {},
      },
    ])
    const { rows } = await getAuthPool().query(
      `select "clientSecret", name from app_auth."oauthClient" where "clientId" = $1`,
      [created.clientId],
    )
    expect(rows[0]).toEqual({
      clientSecret: await hashClientSecret(created.clientSecret),
      name: 'Importer',
    })
  })
})

describe('setOauthClientDisabled', () => {
  test('refuses tokens while disabled and audits both switches without a session', async () => {
    const client = await createClientCredentialsClient(getAuthPool(), {
      clientId: uniqueId('manage-toggle'),
      scopes: [SCOPE_BY_PERMISSION.publish_read],
    })
    const tokenStatus = async () =>
      (
        await requestClientToken(getTestApp(), client, {
          grant_type: 'client_credentials',
        })
      ).status

    expect(
      await setOauthClientDisabled(getAuthPool(), client.clientId, true),
    ).toBe(true)
    expect(await tokenStatus()).not.toBe(200)
    await setOauthClientDisabled(getAuthPool(), client.clientId, false)
    expect(await tokenStatus()).toBe(200)

    expect(await clientAudit(client.clientId)).toEqual([
      {
        action: 'OAUTH_CLIENT_UPDATED',
        user_id: null,
        client_id: null,
        detail: { disabled: true },
      },
      {
        action: 'OAUTH_CLIENT_UPDATED',
        user_id: null,
        client_id: null,
        detail: { disabled: false },
      },
    ])
    expect(
      await setOauthClientDisabled(getAuthPool(), uniqueId('missing'), true),
    ).toBe(false)
  })
})

describe('listOauthClients', () => {
  test('lists a client with its kind and state, never its secret', async () => {
    const client = await createClientCredentialsClient(getAuthPool(), {
      clientId: uniqueId('manage-list'),
      name: 'Listed',
      scopes: [SCOPE_BY_PERMISSION.publish_read],
    })
    await setOauthClientDisabled(getAuthPool(), client.clientId, true)

    const listed = (await listOauthClients(getAuthPool())).find(
      (row) => row.clientId === client.clientId,
    )

    expect(listed).toEqual({
      clientId: client.clientId,
      name: 'Listed',
      kind: 'machine',
      enabled: false,
      scopes: [SCOPE_BY_PERMISSION.publish_read],
    })
  })
})
