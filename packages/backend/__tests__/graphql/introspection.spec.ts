import { afterEach, describe, expect, test, vi } from 'vitest'

import { config } from '#config.js'

import { createTestRuntime } from '../helpers/test-context.js'
import { signedInUser, setup } from '../helpers/utils.js'
import { openWsSubscriber, startWsServer } from '../helpers/ws.js'

vi.mock('#config.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('#config.js')>()
  return { config: { ...actual.config, GRAPHILE_ENV: 'production' } }
})

setup()

const SCHEMA_QUERY = '{ __schema { __typename } }'
const REFUSED = expect.stringContaining('introspection has been disabled')

async function ask(query: string) {
  await using stack = new AsyncDisposableStack()
  const { app } = await createTestRuntime(stack)
  const response = await app.request('/api/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  })
  return response.json()
}

describe('introspection in production', () => {
  afterEach(() => {
    config.GRAPHQL_INTROSPECTION = undefined
  })

  test.each([SCHEMA_QUERY, '{ __type(name: "Query") { name } }'])(
    'refuses %s',
    async (query) => {
      expect(await ask(query)).toMatchObject({ errors: [{ message: REFUSED }] })
    },
  )

  test('refuses it on a socket', async () => {
    const { headers } = await signedInUser('introspection')
    await using server = await startWsServer()
    await using client = await openWsSubscriber(
      server.port,
      Object.fromEntries(headers.entries()),
    )

    await expect(client.subscribe(SCHEMA_QUERY).next()).rejects.toMatchObject([
      { message: REFUSED },
    ])
  })

  test('still names the type of a result', async () => {
    expect(await ask('{ __typename }')).toMatchObject({
      data: { __typename: 'Query' },
    })
  })

  test('answers once GRAPHQL_INTROSPECTION is on', async () => {
    config.GRAPHQL_INTROSPECTION = true

    expect(await ask(SCHEMA_QUERY)).toMatchObject({
      data: { __schema: { __typename: '__Schema' } },
    })
  })
})
