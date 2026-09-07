import { UsageError } from '@rblocks/cli-kit'
import { describe, expect, test } from 'vitest'

import {
  assertComplete,
  missingInputs,
  parseInput,
  passwordProblem,
  requireAdmin,
} from './args.ts'

describe('parseInput', () => {
  test('reads flags and the positional directory', () => {
    const input = parseInput(
      [
        'my-site',
        '--admin-email',
        'me@example.com',
        '--with',
        'service-worker',
        '--skip-install',
        '--no-interaction',
      ],
      {},
    )
    expect(input).toMatchObject({
      dir: 'my-site',
      adminEmail: 'me@example.com',
      with: ['service-worker'],
      skipInstall: true,
      skipDocker: false,
      noInteraction: true,
    })
  })

  test('falls back to the environment counterparts', () => {
    const input = parseInput([], {
      RBLOCKS_ADMIN_EMAIL: 'env@example.com',
      RBLOCKS_ADMIN_PASSWORD: 'hunter22',
      RBLOCKS_OAUTH_CLIENT_ID: 'env-client',
      RBLOCKS_WITH: 'service-worker, other',
      RBLOCKS_PACKAGE_MANAGER: 'npm',
      RBLOCKS_BACKEND_IMAGE: 'rblocks-backend:smoke',
      RBLOCKS_SKIP_DOCKER: '1',
      RBLOCKS_NO_INTERACTION: 'true',
    })
    expect(input).toMatchObject({
      adminEmail: 'env@example.com',
      adminPassword: 'hunter22',
      oauthClientId: 'env-client',
      with: ['service-worker', 'other'],
      packageManager: 'npm',
      backendImage: 'rblocks-backend:smoke',
      skipDocker: true,
      noInteraction: true,
    })
  })

  test('rejects unknown flags, extra positionals and bad package managers', () => {
    expect(() => parseInput(['--bogus'], {})).toThrow(UsageError)
    expect(() => parseInput(['a', 'b'], {})).toThrow('Unexpected arguments')
    expect(() => parseInput(['--package-manager', 'bun'], {})).toThrow(
      /packageManager/u,
    )
    expect(parseInput(['--package-manager', 'yarn'], {}).packageManager).toBe(
      'yarn',
    )
    expect(() =>
      parseInput(['--admin-email', 'nope', '--admin-password', 'short'], {}),
    ).toThrow(UsageError)
  })
})

describe('missingInputs', () => {
  test('lists the directory and admin credentials with their env names', () => {
    const missing = missingInputs(parseInput([], {}))
    expect(missing).toEqual([
      '<dir> (first argument)',
      '--admin-email (or RBLOCKS_ADMIN_EMAIL)',
      '--admin-password (or RBLOCKS_ADMIN_PASSWORD)',
    ])
    expect(() => assertComplete(parseInput([], {}))).toThrow(UsageError)
  })

  test('does not require admin credentials when docker is skipped', () => {
    expect(missingInputs(parseInput(['dir', '--skip-docker'], {}))).toEqual([])
  })
})

describe('requireAdmin', () => {
  test('enforces an email shape and password bounds', () => {
    expect(() =>
      requireAdmin({ adminEmail: 'nope', adminPassword: 'longenough' }),
    ).toThrow('Invalid admin email')
    expect(() =>
      requireAdmin({ adminEmail: 'a@b.co', adminPassword: 'short' }),
    ).toThrow('at least 8')
    expect(passwordProblem('x'.repeat(129))).toContain('at most 128')
    expect(passwordProblem('longenough')).toBeNull()
    expect(
      requireAdmin({ adminEmail: 'a@b.co', adminPassword: 'longenough' }),
    ).toEqual({ email: 'a@b.co', password: 'longenough' })
  })
})
