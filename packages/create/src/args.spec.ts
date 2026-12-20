import { UsageError } from '@rblocks/cli-kit'
import { expect, test } from 'vitest'

import {
  addHelp,
  assertComplete,
  emailProblem,
  missingInputs,
  parseAddInput,
  parseInput,
  passwordProblem,
  requireAdmin,
} from './args.ts'

test('parseInput reads flags and the positional directory', () => {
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

test('parseInput falls back to the environment counterparts', () => {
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

test('parseInput rejects unknown flags, extra positionals and bad package managers', () => {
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

test('missingInputs lists the directory and admin credentials with their env names', () => {
  const missing = missingInputs(parseInput([], {}))
  expect(missing).toEqual([
    '<dir> (first argument)',
    '--admin-email (or RBLOCKS_ADMIN_EMAIL)',
    '--admin-password (or RBLOCKS_ADMIN_PASSWORD)',
  ])
  expect(() => assertComplete(parseInput([], {}))).toThrow(UsageError)
})

test('missingInputs does not require admin credentials when docker is skipped', () => {
  expect(missingInputs(parseInput(['dir', '--skip-docker'], {}))).toEqual([])
})

test('missingInputs asks for the email alone when only production needs it', () => {
  const input = parseInput(['dir', '--skip-docker'], {})
  expect(missingInputs(input, true)).toEqual([
    '--admin-email (or RBLOCKS_ADMIN_EMAIL)',
  ])
})

test('requireAdmin enforces an email shape and password bounds', () => {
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

test('parseInput collects feature inputs and the git switch', () => {
  const input = parseInput(
    [
      '--input',
      'SITE_DOMAIN=www.example.com',
      '--input',
      'EMPTY=',
      '--skip-git',
    ],
    { RBLOCKS_INPUT: 'IGNORED=1' },
  )
  expect(input.input).toEqual({ SITE_DOMAIN: 'www.example.com', EMPTY: '' })
  expect(input.skipGit).toBe(true)
  expect(parseInput([], { RBLOCKS_SKIP_GIT: '1' }).skipGit).toBe(true)
  expect(() => parseInput(['--input', 'lower=x'], {})).toThrow(
    'Expected NAME=value',
  )
})

test('parseInput rejects values that cannot be written into the templates', () => {
  expect(() => parseInput(['--oauth-client-id', "o'brien-web"], {})).toThrow(
    '--oauth-client-id takes',
  )
  expect(() =>
    parseInput(['--backend-image', "rblocks-backend:x'; process.exit()"], {}),
  ).toThrow('--backend-image takes an image reference')
  expect(
    parseInput(
      ['--backend-image', 'ghcr.io/bowlingx/rblocks-backend:0.3.2@sha256:abc'],
      {},
    ).backendImage,
  ).toBe('ghcr.io/bowlingx/rblocks-backend:0.3.2@sha256:abc')
})

test('parseAddInput takes the features as arguments', () => {
  const input = parseAddInput(
    ['docker', 'github-actions', '--input', 'A=b', '--skip-install'],
    { RBLOCKS_ADMIN_EMAIL: 'env@example.com' },
  )
  expect(input).toMatchObject({
    features: ['docker', 'github-actions'],
    input: { A: 'b' },
    skipInstall: true,
    adminEmail: 'env@example.com',
  })
  expect(parseAddInput([], {}).features).toEqual([])
})

test('parseAddInput refuses the flags that only create a site', () => {
  expect(() => parseAddInput(['docker', '--skip-git'], {})).toThrow(UsageError)
})

test('addHelp lists the features and only its own flags', () => {
  const help = addHelp([['docker', 'Any Docker host']])
  expect(help).toContain('docker  Any Docker host')
  expect(help).toContain('--backend-image')
  expect(help).not.toContain('--skip-docker')
})

test('emailProblem explains an address that is none', () => {
  expect(emailProblem('me@example.com')).toBeNull()
  expect(emailProblem('admin')).toContain('Invalid admin email')
})
