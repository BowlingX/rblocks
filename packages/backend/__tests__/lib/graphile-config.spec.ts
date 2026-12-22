import type { Pool } from 'pg'

import { describe, expect, test, vi } from 'vitest'

import type { AppAuthInstance } from '#lib/auth.js'

vi.mock('#config.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('#config.js')>()
  return { config: { ...actual.config, GRAPHILE_ENV: 'production' } }
})

const { config } = await import('#config.js')
const { createPreset } = await import('#pg/graphile-config.js')

const preset = () => createPreset({} as Pool, {} as AppAuthInstance, {} as Pool)

describe('createPreset in production', () => {
  test('serves no GraphQL IDE', () => {
    expect(preset().grafserv?.graphiql).toBe(false)
  })

  test('limits how long an operation may plan and run', () => {
    expect(preset().grafast?.timeouts).toEqual({
      planning: 500,
      execution: 60_000,
    })
  })

  test('turns a limit of 0 off', () => {
    Object.assign(config, {
      GRAPHQL_PLANNING_TIMEOUT: 0,
      GRAPHQL_EXECUTION_TIMEOUT: 0,
    })

    expect(preset().grafast?.timeouts).toEqual({})
  })
})
