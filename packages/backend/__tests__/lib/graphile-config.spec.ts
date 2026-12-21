import type { Pool } from 'pg'

import { describe, expect, test, vi } from 'vitest'

import type { AppAuthInstance } from '#lib/auth.js'

vi.mock('#config.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('#config.js')>()
  return { config: { ...actual.config, GRAPHILE_ENV: 'production' } }
})

const { createPreset } = await import('#pg/graphile-config.js')

describe('createPreset in production', () => {
  test('serves no GraphQL IDE', () => {
    const preset = createPreset({} as Pool, {} as AppAuthInstance, {} as Pool)

    expect(preset.grafserv?.graphiql).toBe(false)
  })
})
