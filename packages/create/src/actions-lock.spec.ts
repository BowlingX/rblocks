import { expect, test } from 'vitest'
import { parse } from 'yaml'

import { ACTIONS_LOCK, withActionsLocks } from './actions-lock.ts'
import { featuresOf, readFile, scaffoldSite } from './site-fixture.ts'

const vps = featuresOf('vps')
const lockOf = (...names: string[]) =>
  readFile(scaffoldSite({ features: featuresOf(...names) }), ACTIONS_LOCK)

const SITE_IMAGE = '.github/workflows/site-image.yml'
const DEPLOY = '.github/workflows/deploy.yml'

test('the lockfile covers the workflows of every chosen feature', () => {
  const { workflows, dependencies } = parse(lockOf('vps')) as {
    workflows: Record<string, string[]>
    dependencies: Record<string, unknown>
  }
  expect(Object.keys(workflows)).toEqual([SITE_IMAGE, DEPLOY])
  expect(Object.keys(dependencies)).toEqual(
    expect.arrayContaining(Object.values(workflows).flat()),
  )
})

test('workflows and actions already locked stay as they are', () => {
  const source = lockOf('github-actions').replaceAll('v7.0.1', 'v8.0.0')
  const merged = withActionsLocks(source, vps)
  expect(parse(merged)).toMatchObject({
    workflows: {
      [SITE_IMAGE]: expect.arrayContaining(['actions/checkout@v8.0.0']),
      [DEPLOY]: expect.arrayContaining(['actions/checkout@v7.0.1']),
    },
  })
  expect(withActionsLocks(merged, vps)).toBe(merged)
})

test('a lockfile that cannot be read stops the change', () => {
  expect(() => withActionsLocks('workflows: [', vps)).toThrow(
    `Nothing was changed, because ${ACTIONS_LOCK} cannot be extended`,
  )
})
