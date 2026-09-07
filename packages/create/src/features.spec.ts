import { UsageError } from '@rblocks/cli-kit'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

import { listFeatures, resolveFeatures } from './features.ts'
import { templatesDir } from './scaffold.ts'

const featuresDir = path.join(templatesDir, 'features')

describe('features', () => {
  test('lists the service worker feature with its manifest', () => {
    const [feature] = listFeatures(featuresDir)
    expect(feature).toMatchObject({
      name: 'service-worker',
      packageJson: { scripts: { build: expect.stringContaining('serwist') } },
      gitignore: ['public/sw.js', 'public/sw.js.map'],
    })
  })

  test('resolves known names and rejects unknown ones', () => {
    const available = listFeatures(featuresDir)
    expect(resolveFeatures(['service-worker'], available)).toHaveLength(1)
    expect(resolveFeatures([], available)).toEqual([])
    expect(() => resolveFeatures(['nope'], available)).toThrow(UsageError)
    expect(() => resolveFeatures(['nope'], available)).toThrow('service-worker')
  })

  test('returns nothing for a missing features directory', () => {
    expect(listFeatures(path.join(featuresDir, 'missing'))).toEqual([])
  })
})
