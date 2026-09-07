import { UsageError } from '@rblocks/cli-kit'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

import { parseInput } from './args.ts'
import { listFeatures } from './features.ts'
import { resolveOptions } from './options.ts'
import { templatesDir } from './scaffold.ts'

const versions = { core: '0.3.0', next: '0.3.3', backend: '0.3.2' }
const available = listFeatures(path.join(templatesDir, 'features'))
const defaults = { versions, packageManager: 'npm' as const }

describe('resolveOptions', () => {
  test('derives the app name, client id, image and package manager', () => {
    const options = resolveOptions(
      parseInput(
        ['My Site', '--admin-email', 'a@b.co', '--admin-password', 'hunter22'],
        {},
      ),
      available,
      defaults,
    )
    expect(options).toMatchObject({
      dir: path.resolve('My Site'),
      appName: 'my-site',
      admin: { email: 'a@b.co', password: 'hunter22' },
      oauthClientId: 'my-site-web',
      backendImage: 'ghcr.io/bowlingx/rblocks-backend:0.3.2',
      packageManager: 'npm',
      features: [],
      skipDocker: false,
    })
  })

  test('honours explicit overrides and features', () => {
    const options = resolveOptions(
      parseInput(
        [
          'site',
          '--skip-docker',
          '--oauth-client-id',
          'custom',
          '--backend-image',
          'rblocks-backend:smoke',
          '--package-manager',
          'pnpm',
          '--with',
          'service-worker',
        ],
        {},
      ),
      available,
      defaults,
    )
    expect(options.oauthClientId).toBe('custom')
    expect(options.backendImage).toBe('rblocks-backend:smoke')
    expect(options.packageManager).toBe('pnpm')
    expect(options.features.map((feature) => feature.name)).toEqual([
      'service-worker',
    ])
  })

  test('validates admin credentials unless docker is skipped', () => {
    expect(() =>
      resolveOptions(parseInput(['site'], {}), available, defaults),
    ).toThrow(UsageError)
    expect(() =>
      resolveOptions(
        parseInput(['site', '--skip-docker'], {}),
        available,
        defaults,
      ),
    ).not.toThrow()
  })
})
