import { afterEach, expect, test, vi } from 'vitest'

import { cloudflareZone } from './env.js'

afterEach(() => {
  vi.unstubAllEnvs()
})

test('cloudflareZone is undefined while BLOCKS_CDN is off', () => {
  expect(
    cloudflareZone({
      BLOCKS_CDN: 'off',
      BLOCKS_CLOUDFLARE_ZONE_ID: undefined,
      BLOCKS_CLOUDFLARE_API_TOKEN: undefined,
    }),
  ).toBeUndefined()
})

test('cloudflareZone needs the zone id and the purge token behind Cloudflare', () => {
  expect(
    cloudflareZone({
      BLOCKS_CDN: 'cloudflare',
      BLOCKS_CLOUDFLARE_ZONE_ID: 'zone',
      BLOCKS_CLOUDFLARE_API_TOKEN: 'token',
    }),
  ).toEqual({ zoneId: 'zone', apiToken: 'token' })
  expect(() =>
    cloudflareZone({
      BLOCKS_CDN: 'cloudflare',
      BLOCKS_CLOUDFLARE_ZONE_ID: 'zone',
      BLOCKS_CLOUDFLARE_API_TOKEN: undefined,
    }),
  ).toThrow('BLOCKS_CDN=cloudflare needs')
})

test('cloudflareZone reads empty variables as unset', () => {
  vi.stubEnv('BLOCKS_CDN', '')
  vi.stubEnv('BLOCKS_CLOUDFLARE_ZONE_ID', '')
  vi.stubEnv('BLOCKS_CLOUDFLARE_API_TOKEN', '')
  expect(cloudflareZone()).toBeUndefined()
  vi.stubEnv('BLOCKS_CDN', 'cloudflare')
  expect(() => cloudflareZone()).toThrow('BLOCKS_CDN=cloudflare needs')
})
