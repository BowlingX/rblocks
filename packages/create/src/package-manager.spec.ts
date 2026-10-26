import { expect, test } from 'vitest'

import {
  frozenInstall,
  resolvePackageManager,
  supportsReleaseAge,
} from './package-manager.ts'

const unprobed = () => {
  throw new Error('probed')
}

test('resolvePackageManager takes the one that ran the command, with its version', () => {
  expect(
    resolvePackageManager(
      undefined,
      'pnpm/10.33.4 npm/? node/v26.12.1 darwin arm64',
      unprobed,
    ),
  ).toEqual({ name: 'pnpm', version: '10.33.4' })
})

test('resolvePackageManager asks a requested package manager for its version', () => {
  expect(
    resolvePackageManager('yarn', 'pnpm/10.33.4 node/v26.12.1', (pm) =>
      pm === 'yarn' ? '1.22.22' : undefined,
    ),
  ).toEqual({ name: 'yarn', version: '1.22.22' })
})

test('resolvePackageManager prefers an installed pnpm over npm', () => {
  expect(resolvePackageManager(undefined, '', () => '12.15.0')).toEqual({
    name: 'pnpm',
    version: '12.15.0',
  })
  expect(
    resolvePackageManager(undefined, '', (pm) =>
      pm === 'npm' ? '11.6.0' : undefined,
    ),
  ).toEqual({ name: 'npm', version: '11.6.0' })
})

test('supportsReleaseAge starts at pnpm 10.16', () => {
  expect(
    ['9.15.9', '10.0.0', '10.15.1', '10.16.0', '11.0.0', undefined].map(
      supportsReleaseAge,
    ),
  ).toEqual([false, false, false, true, true, false])
})

test('frozenInstall uses the frozen flag of the yarn line', () => {
  expect(frozenInstall('yarn', '1.22.22')).toBe(
    'yarn install --frozen-lockfile',
  )
  expect(frozenInstall('yarn', '4.10.3')).toBe('yarn install --immutable')
})
