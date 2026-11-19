import { SCOPE_BY_PERMISSION } from '@rblocks/core/auth-actions'
import { describe, expect, test } from 'vitest'

import {
  ensureMachineClient,
  ensureResourceServerClient,
} from '#lib/oauth-clients/ensure-client.js'

import { fetchClientCredentialsToken } from '../helpers/oauth.js'
import { getAuthPool, getTestApp, setup, uniqueId } from '../helpers/utils.js'

setup()

const machineClient = () => ({
  clientId: uniqueId('ensure-machine'),
  clientSecret: 'from-the-environment',
  name: 'Ensured site',
  scopes: [SCOPE_BY_PERMISSION.content_read_published],
})

async function storedScopes(clientId: string) {
  const { rows } = await getAuthPool().query<{ scopes: string[] }>(
    `select scopes from "oauthClient" where "clientId" = $1`,
    [clientId],
  )
  return rows[0]?.scopes
}

describe('ensureMachineClient', () => {
  test('creates the client, then leaves a matching one alone', async () => {
    const input = machineClient()

    await expect(ensureMachineClient(getAuthPool(), input)).resolves.toBe(true)
    await expect(ensureMachineClient(getAuthPool(), input)).resolves.toBe(false)
  })

  test('takes over a secret that changed in the environment', async () => {
    const input = machineClient()
    await ensureMachineClient(getAuthPool(), input)

    const rotated = { ...input, clientSecret: 'rotated-in-the-environment' }
    await expect(ensureMachineClient(getAuthPool(), rotated)).resolves.toBe(
      true,
    )

    const token = await fetchClientCredentialsToken(getTestApp(), rotated)
    expect(token.access_token).toBeTruthy()
    await expect(
      fetchClientCredentialsToken(getTestApp(), input),
    ).rejects.toThrow('401')
  })

  test('replaces the scopes when the grant changed', async () => {
    const input = machineClient()
    await ensureMachineClient(getAuthPool(), input)

    const scopes = [
      SCOPE_BY_PERMISSION.content_read_published,
      SCOPE_BY_PERMISSION.schema_sync,
    ]
    await expect(
      ensureMachineClient(getAuthPool(), { ...input, scopes }),
    ).resolves.toBe(true)
    expect(await storedScopes(input.clientId)).toEqual(scopes)
  })

  test('repairs a client whose machine token scopes drifted', async () => {
    const input = machineClient()
    await ensureMachineClient(getAuthPool(), input)
    await getAuthPool().query(
      `update "oauthClient" set "clientCredentialsScopes" = '[]' where "clientId" = $1`,
      [input.clientId],
    )

    await expect(ensureMachineClient(getAuthPool(), input)).resolves.toBe(true)
    const token = await fetchClientCredentialsToken(getTestApp(), input)
    expect(token.access_token).toBeTruthy()
  })
})

describe('ensureResourceServerClient', () => {
  test('creates the token exchange client once', async () => {
    const input = {
      clientId: uniqueId('ensure-mcp'),
      clientSecret: 'mcp-from-the-environment',
      name: 'Ensured MCP',
    }

    await expect(
      ensureResourceServerClient(getAuthPool(), input),
    ).resolves.toBe(true)
    await expect(
      ensureResourceServerClient(getAuthPool(), input),
    ).resolves.toBe(false)
  })

  test('keeps the resources an operator restricted it to', async () => {
    const input = {
      clientId: uniqueId('ensure-mcp'),
      clientSecret: 'mcp-from-the-environment',
      name: 'Ensured MCP',
    }
    await ensureResourceServerClient(getAuthPool(), input)
    const restricted = {
      provisioned: true,
      subjectResources: ['https://a.test'],
    }
    await getAuthPool().query(
      `update "oauthClient" set metadata = $2 where "clientId" = $1`,
      [input.clientId, JSON.stringify(restricted)],
    )

    await expect(
      ensureResourceServerClient(getAuthPool(), input),
    ).resolves.toBe(false)
  })
})
