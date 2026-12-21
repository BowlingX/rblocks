import { afterEach, expect, test, vi } from 'vitest'

import { cloudflareZone } from './env.js'

afterEach(() => {
  vi.unstubAllEnvs()
})

test('cloudflareZone is undefined while BLOCKS_CDN is off', () => {
  expect(
    cloudflareZone('site', {
      BLOCKS_CDN: 'off',
      BLOCKS_CLOUDFLARE_ZONE_ID: undefined,
      BLOCKS_CLOUDFLARE_API_TOKEN: undefined,
      BLOCKS_SELF_URL: 'https://www.example.com',
      BLOCKS_CLOUDFLARE_PLAN: 'free',
    }),
  ).toBeUndefined()
})

test('cloudflareZone needs the zone id and the purge token behind Cloudflare, and scopes tags to the site host', () => {
  expect(
    cloudflareZone('site', {
      BLOCKS_CDN: 'cloudflare',
      BLOCKS_CLOUDFLARE_ZONE_ID: 'zone',
      BLOCKS_CLOUDFLARE_API_TOKEN: 'token',
      BLOCKS_SELF_URL: 'https://www.example.com',
      BLOCKS_CLOUDFLARE_PLAN: 'free',
    }),
  ).toEqual({
    zoneId: 'zone',
    apiToken: 'token',
    site: 'www.example.com',
    siteTag: 'site',
    plan: 'free',
  })
  expect(() =>
    cloudflareZone('site', {
      BLOCKS_CDN: 'cloudflare',
      BLOCKS_CLOUDFLARE_ZONE_ID: 'zone',
      BLOCKS_CLOUDFLARE_API_TOKEN: undefined,
      BLOCKS_SELF_URL: 'https://www.example.com',
      BLOCKS_CLOUDFLARE_PLAN: 'free',
    }),
  ).toThrow('BLOCKS_CDN=cloudflare needs')
})

test('cloudflareZone reads empty variables as unset', () => {
  vi.stubEnv('BLOCKS_CDN', '')
  vi.stubEnv('BLOCKS_CLOUDFLARE_ZONE_ID', '')
  vi.stubEnv('BLOCKS_CLOUDFLARE_API_TOKEN', '')
  expect(cloudflareZone('site')).toBeUndefined()
  vi.stubEnv('BLOCKS_CDN', 'cloudflare')
  expect(() => cloudflareZone('site')).toThrow('BLOCKS_CDN=cloudflare needs')
})
