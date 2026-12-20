import { UsageError } from '@rblocks/cli-kit'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { expect, test } from 'vitest'

import { readProject } from './project.ts'

const site = { name: '@acme/Site', dependencies: { '@rblocks/next': '0.3.3' } }

function siteOf(files: Record<string, string>, manifest: object = site) {
  const dir = mkdtempSync(path.join(tmpdir(), 'project-'))
  writeFileSync(path.join(dir, 'package.json'), JSON.stringify(manifest))
  for (const [file, contents] of Object.entries(files)) {
    writeFileSync(path.join(dir, file), contents)
  }
  return dir
}

test('reads the names and the backend image, with .env before .env.example', () => {
  const dir = siteOf({
    '.env.example':
      'RBLOCKS_APP_NAME=my-site\nRBLOCKS_BACKEND_IMAGE=backend:1\n# BLOCKS_OAUTH_CLIENT_ID=\n',
    '.env': 'RBLOCKS_BACKEND_IMAGE=backend:2\nBLOCKS_OAUTH_CLIENT_ID=custom\n',
  })
  expect(readProject(dir, {})).toMatchObject({
    appName: 'my-site',
    backendImage: 'backend:2',
    oauthClientId: 'custom',
  })
  expect(
    readProject(dir, { backendImage: 'backend:3', oauthClientId: 'flag' }),
  ).toMatchObject({ backendImage: 'backend:3', oauthClientId: 'flag' })
})

test('falls back to the package name', () => {
  expect(readProject(siteOf({}), {})).toMatchObject({
    appName: 'site',
    oauthClientId: 'site-web',
    backendImage: undefined,
  })
})

test('uses the package manager the site declares, else the one of its lockfile', () => {
  const declared = siteOf({}, { ...site, packageManager: 'yarn@4.1.0+sha.1' })
  expect(readProject(declared, {})).toMatchObject({
    packageManager: 'yarn',
    packageManagerVersion: '4.1.0',
  })
  expect(readProject(declared, { packageManager: 'npm' })).toMatchObject({
    packageManager: 'npm',
  })
  const locked = siteOf({ 'package-lock.json': '{}' })
  expect(readProject(locked, {})).toMatchObject({ packageManager: 'npm' })
})

test('refuses a directory without an rblocks site', () => {
  const empty = mkdtempSync(path.join(tmpdir(), 'project-'))
  expect(() => readProject(empty, {})).toThrow(UsageError)
  expect(() => readProject(siteOf({}, { name: 'other' }), {})).toThrow(
    'No rblocks site in',
  )
})
