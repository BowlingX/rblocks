import Cloudflare from 'cloudflare'
import { afterEach, expect, test, vi } from 'vitest'

import {
  cacheRules,
  configRules,
  pointDomains,
  responseRules,
  zoneOf,
} from '../templates/features/cloudflare/files/deploy/cloudflare/setup.ts'

const settings = {
  DOMAIN: 'example.com',
  SITE_DOMAIN: 'www.example.com',
  CMS_DOMAIN: 'cms.example.com',
  MEDIA_DOMAIN: 'media.example.com',
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('the cache rules store the site as long as it allows and images for a day, but never what an editor previews or a router address without the router', () => {
  const respectOrigin = {
    cache: true,
    edge_ttl: { mode: 'respect_origin' },
    browser_ttl: { mode: 'respect_origin' },
  }
  expect(cacheRules(settings)).toMatchObject([
    {
      ref: 'rblocks_www.example.com_site',
      expression: '(http.host eq "www.example.com")',
      action: 'set_cache_settings',
      action_parameters: respectOrigin,
    },
    {
      ref: 'rblocks_www.example.com_preview',
      expression:
        '(http.host eq "www.example.com" and (http.cookie contains "__prerender_bypass" or http.cookie contains "rblocks.preview"))',
      action: 'set_cache_settings',
      action_parameters: { cache: false },
    },
    {
      ref: 'rblocks_www.example.com_router',
      expression:
        '(http.host eq "www.example.com" and any(http.request.uri.args.names[*] eq "_rsc") and not any(http.request.headers["rsc"][*] eq "1"))',
      action: 'set_cache_settings',
      action_parameters: { cache: false },
    },
    {
      ref: 'rblocks_www.example.com_media',
      expression: '(http.host eq "media.example.com")',
      action: 'set_cache_settings',
      action_parameters: {
        ...respectOrigin,
        edge_ttl: { mode: 'override_origin', default: 86_400 },
      },
    },
  ])
})

test('the response rule keeps every site response but build files out of the cache unless the site tagged it and Next.js served it fresh', () => {
  expect(responseRules(settings)).toMatchObject([
    {
      ref: 'rblocks_www.example.com_untagged',
      expression:
        '(http.host eq "www.example.com" and not starts_with(http.request.uri.path, "/_next/static/") and not ((any(http.response.headers["x-rblocks-cdn"][*] eq "tagged")) and (any(http.response.headers["x-nextjs-cache"][*] eq "HIT") or any(http.response.headers["x-nextjs-cache"][*] eq "MISS") or any(http.response.headers["x-nextjs-cache"][*] eq "REVALIDATED"))))',
      action: 'set_cache_control',
      action_parameters: {
        'no-store': { operation: 'set', cloudflare_only: true },
      },
    },
  ])
})

test('the configuration rule checks the server certificate on the proxied hosts only', () => {
  expect(configRules(settings)).toMatchObject([
    {
      ref: 'rblocks_www.example.com_origin',
      expression:
        '(http.host in {"example.com" "www.example.com" "media.example.com"})',
      action: 'set_config',
      action_parameters: { ssl: 'strict', email_obfuscation: false },
    },
  ])
})

test('a site on a subdomain leaves the domain itself alone', () => {
  const shop = {
    ...settings,
    SITE_DOMAIN: 'shop.example.com',
    MEDIA_DOMAIN: 'shop-media.example.com',
  }
  expect(configRules(shop)).toMatchObject([
    {
      ref: 'rblocks_shop.example.com_origin',
      expression:
        '(http.host in {"shop.example.com" "shop-media.example.com"})',
    },
  ])
})

test('pointing the domains at the server replaces their other A, AAAA and CNAME records', async () => {
  const existing = [
    {
      id: 'cname',
      type: 'CNAME',
      name: 'www.example.com',
      content: 'example.com',
    },
    {
      id: 'aaaa',
      type: 'AAAA',
      name: 'www.example.com',
      content: '2001:db8::1',
    },
    { id: 'txt', type: 'TXT', name: 'www.example.com', content: 'verify' },
    {
      id: 'old',
      type: 'A',
      name: 'media.example.com',
      content: '198.51.100.1',
    },
  ]
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (input, init) => {
      const url = new URL(String(input))
      const method = init?.method ?? 'GET'
      const name = decodeURIComponent(url.search).match(
        /exact\]?=([^&]+)/u,
      )?.[1]
      const body = init?.body ? (JSON.parse(String(init.body)) as object) : {}
      calls.push(
        method === 'GET'
          ? `list ${name}`
          : `${method} ${url.pathname.split('/dns_records')[1]} ${JSON.stringify(body)}`,
      )
      const result =
        method === 'GET'
          ? existing.filter((record) => record.name === name)
          : { id: 'new' }
      return Response.json({ success: true, errors: [], messages: [], result })
    }),
  )
  vi.spyOn(console, 'log').mockReturnValue()
  const client = new Cloudflare({ apiToken: 'token', maxRetries: 0 })
  const changes = await Promise.all(
    pointDomains(client, 'zone', settings, '203.0.113.5'),
  )
  expect(calls.filter((call) => !call.startsWith('list'))).toEqual([])
  await Promise.all(changes.map((change) => change()))
  const record = (name: string, proxied: boolean) =>
    JSON.stringify({
      name,
      type: 'A',
      content: '203.0.113.5',
      proxied,
      ttl: 1,
      comment: 'rblocks',
    })
  const writes = calls.filter((call) => !call.startsWith('list'))
  const www = `POST  ${record('www.example.com', true)}`
  expect(writes.toSorted()).toEqual(
    [
      `POST  ${record('example.com', true)}`,
      'DELETE /cname {}',
      'DELETE /aaaa {}',
      www,
      `PATCH /old ${record('media.example.com', true)}`,
      `POST  ${record('cms.example.com', false)}`,
    ].toSorted(),
  )
  expect(writes.indexOf(www)).toBeGreaterThan(writes.indexOf('DELETE /aaaa {}'))
  expect(writes.indexOf(www)).toBeGreaterThan(
    writes.indexOf('DELETE /cname {}'),
  )
})

test('the zone of a subdomain is its nearest parent that is a zone', async () => {
  const zones: Record<string, string> = {
    'example.com': 'parent',
    'shop.example.com': 'child',
  }
  const asked: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (input) => {
      const name = new URL(String(input)).searchParams.get('name') ?? ''
      asked.push(name)
      const id = zones[name]
      return Response.json({
        success: true,
        errors: [],
        messages: [],
        result: id ? [{ id, name }] : [],
      })
    }),
  )
  const client = new Cloudflare({ apiToken: 'token', maxRetries: 0 })
  await expect(zoneOf(client, 'www.shop.example.com')).resolves.toBe('child')
  await expect(zoneOf(client, 'test.example.com')).resolves.toBe('parent')
  await expect(zoneOf(client, 'example.org')).rejects.toThrow(
    'No zone this token can read holds example.org',
  )
  expect(asked).not.toContain('com')
})
