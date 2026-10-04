import { MACHINE_CLIENT_SCOPES } from '@rblocks/core/auth-actions'
import { afterAll, beforeAll, describe, test } from 'vitest'

import {
  createTestOAuthClient,
  fetchClientCredentialsToken,
} from '../helpers/oauth.js'
import { getTestApp, setup } from '../helpers/utils.js'
import {
  expectPublishCreateEvent,
  startWsServer,
  type WsTestServer,
} from '../helpers/ws.js'

setup()

describe('GraphQL subscriptions with bearer (service) auth', () => {
  let serverHandle: WsTestServer
  let token: string

  beforeAll(async () => {
    serverHandle = await startWsServer()
    const client = await createTestOAuthClient({
      scopes: [...MACHINE_CLIENT_SCOPES],
    })
    const tokenResp = await fetchClientCredentialsToken(getTestApp(), client)
    token = tokenResp.access_token
  })

  afterAll(async () => {
    await serverHandle[Symbol.asyncDispose]()
  }, 30_000)

  test('publishChanged authenticates via bearer token on WS upgrade', async () => {
    await expectPublishCreateEvent(
      serverHandle.port,
      { Authorization: `Bearer ${token}` },
      'subs-bearer-trigger',
    )
  })
})
