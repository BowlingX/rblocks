import { UsageError } from '@rblocks/cli-kit'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

import {
  givenInputs,
  listFeatures,
  resolveFeatures,
  missingFeatureInputs,
  resolveInputs,
} from './features.ts'
import { templatesDir } from './scaffold.ts'

const featuresDir = path.join(templatesDir, 'features')

describe('features', () => {
  test('lists the service worker feature with its manifest', () => {
    const feature = listFeatures(featuresDir).find(
      ({ name }) => name === 'service-worker',
    )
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

describe('feature inputs', () => {
  const railway = resolveFeatures(['railway'], listFeatures(featuresDir))
  const domains = {
    SITE_DOMAIN: 'www.example.com',
    CMS_DOMAIN: 'cms.example.com',
    MEDIA_DOMAIN: 'media.example.com',
  }

  test('takes flags over the environment and fills in defaults', () => {
    expect(
      resolveInputs(railway, domains, {
        RBLOCKS_SITE_DOMAIN: 'ignored.example.com',
        RBLOCKS_MAIL_PROVIDER: 'none',
      }),
    ).toEqual({
      ...domains,
      RAILWAY_REGION: 'europe-west4-drams3a',
      MAIL_PROVIDER: 'none',
      MAIL_DOMAIN: '',
    })
  })

  test('names every missing input with its flag and environment variable', () => {
    expect(() => resolveInputs(railway, {}, {})).toThrow(
      '--input SITE_DOMAIN=<www.example.com> (or RBLOCKS_SITE_DOMAIN)',
    )
    expect(
      missingFeatureInputs(
        railway,
        {},
        {
          RBLOCKS_SITE_DOMAIN: 'www.example.com',
          RBLOCKS_CMS_DOMAIN: 'cms.example.com',
        },
      ),
    ).toEqual([
      '--input MEDIA_DOMAIN=<media.example.com> (or RBLOCKS_MEDIA_DOMAIN)',
    ])
  })

  test('rejects values outside the pattern or the choices', () => {
    expect(() =>
      givenInputs(railway, { SITE_DOMAIN: "x'; process.exit()" }, {}),
    ).toThrow('SITE_DOMAIN must look like www.example.com')
    expect(() =>
      givenInputs(railway, { MAIL_PROVIDER: 'postfix' }, {}),
    ).toThrow('resend, smtp, none')
  })

  test('rejects inputs no chosen feature takes', () => {
    expect(() =>
      givenInputs([], { SITE_DOMAIN: 'www.example.com' }, {}),
    ).toThrow(UsageError)
  })
})
