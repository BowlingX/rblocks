import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

import { backendImageFor, readVersions } from './versions.ts'

const siblings = { core: '1.2.3', next: '1.2.6', backend: '1.2.5' }

function workspace(devDependencies: Record<string, string>) {
  const root = mkdtempSync(path.join(tmpdir(), 'versions-'))
  const dir = path.join(root, 'create-app')
  mkdirSync(dir)
  writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ version: '0.0.0', devDependencies }),
  )
  for (const [name, version] of Object.entries(siblings)) {
    mkdirSync(path.join(root, name))
    writeFileSync(
      path.join(root, name, 'package.json'),
      JSON.stringify({ version }),
    )
  }
  return dir
}

describe('readVersions', () => {
  test('uses the exact pins pnpm wrote into the published manifest', () => {
    const dir = workspace({
      '@rblocks/core': '0.4.0',
      '@rblocks/next': '0.4.3',
      '@rblocks/backend': '0.4.2',
    })
    expect(readVersions(dir)).toEqual({
      core: '0.4.0',
      next: '0.4.3',
      backend: '0.4.2',
    })
  })

  test('falls back to the sibling workspace manifests for workspace specs', () => {
    const dir = workspace({
      '@rblocks/core': 'workspace:*',
      '@rblocks/next': 'workspace:*',
      '@rblocks/backend': 'workspace:*',
    })
    expect(readVersions(dir)).toEqual(siblings)
  })

  test('fails when a pin is missing', () => {
    const dir = workspace({ '@rblocks/core': '0.4.0' })
    expect(() => readVersions(dir)).toThrow('@rblocks/next')
  })

  test('derives the backend image from the backend version', () => {
    expect(
      backendImageFor({
        core: '0.4.0',
        next: '0.4.0',
        backend: '0.4.2',
      }),
    ).toBe('ghcr.io/bowlingx/rblocks-backend:0.4.2')
  })
})
