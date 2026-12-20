import { UsageError } from '@rblocks/cli-kit'
import path from 'node:path'
import { expect, test } from 'vitest'

import { parseInput } from './args.ts'
import { needsAdminEmail, resolveOptions } from './options.ts'
import { available, featuresOf } from './site-fixture.ts'

const versions = { core: '0.3.0', next: '0.3.3', backend: '0.3.2' }
const defaults = { versions, packageManager: 'npm' as const }

test('resolveOptions derives the app name, client id, image and package manager', () => {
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

test('resolveOptions honours explicit overrides and features', () => {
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

test('resolveOptions validates admin credentials unless docker is skipped', () => {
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

test('resolveOptions resolves the inputs of the chosen features', () => {
  const options = resolveOptions(
    parseInput(['site', '--skip-docker', '--with', 'railway'], {}),
    available,
    {
      ...defaults,
      env: {
        RBLOCKS_SITE_DOMAIN: 'www.example.com',
        RBLOCKS_CMS_DOMAIN: 'cms.example.com',
        RBLOCKS_MEDIA_DOMAIN: 'media.example.com',
      },
    },
  )
  expect(options.inputs).toMatchObject({
    SITE_DOMAIN: 'www.example.com',
    MAIL_PROVIDER: 'resend',
  })
  expect(options.skipGit).toBe(false)
})

test('resolveOptions keeps the admin email for the deployment without Docker', () => {
  const options = resolveOptions(
    parseInput(['site', '--skip-docker', '--admin-email', 'me@corp.com'], {}),
    available,
    defaults,
  )
  expect(options.admin).toBeUndefined()
  expect(options.adminEmail).toBe('me@corp.com')
})

test('the admin email is needed for the local stack and for production secrets', () => {
  expect(needsAdminEmail({ skipDocker: false }, [])).toBe(true)
  const skipped = { skipDocker: true }
  expect(needsAdminEmail(skipped, [])).toBe(false)
  expect(needsAdminEmail(skipped, featuresOf('github-actions'))).toBe(false)
  expect(needsAdminEmail(skipped, featuresOf('docker'))).toBe(true)
  expect(needsAdminEmail(skipped, featuresOf('railway'))).toBe(true)
})
