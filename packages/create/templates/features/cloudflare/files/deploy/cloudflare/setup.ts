import {
  CDN_MARKER,
  CDN_MARKER_VALUE,
  PREVIEW_COOKIES,
} from '@rblocks/next/cdn'
import Cloudflare, { NotFoundError } from 'cloudflare'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { isIP } from 'node:net'
import path from 'node:path'
import { parseEnv } from 'node:util'

const USAGE = `Usage: CLOUDFLARE_API_TOKEN=<token> cdn:setup [<address of the server>]

Puts the site behind Cloudflare, in the zone of DOMAIN from .env.docker: cache
rules that store pages and images but never what editors preview, a rule that
stores nothing the site did not tag, and a configuration rule that checks the
server's certificate on the site's hosts. With the server's address, the site,
the domain and the media host point to it through Cloudflare, replacing their
other A, AAAA and CNAME records, and the backend points to it directly. Run it
again after changing the domains.

The token needs Zone Read, DNS Edit, Cache Rules Edit and Config Rules Edit for
the zone. It is not stored.`

const ENV_FILE = path.resolve(import.meta.dirname, '../../.env.docker')
const REF_PREFIX = 'rblocks_'
const PURGE_TOKEN_URL =
  'https://dash.cloudflare.com/profile/api-tokens (Create Token, Custom token, permission Zone / Cache Purge / Purge, for this zone only)'
const RESPECT_ORIGIN = {
  cache: true,
  edge_ttl: { mode: 'respect_origin' },
  browser_ttl: { mode: 'respect_origin' },
} as const
const FRESH_IN_NEXT = ['HIT', 'MISS', 'REVALIDATED']

type Phase =
  | 'http_request_cache_settings'
  | 'http_response_cache_settings'
  | 'http_config_settings'
type Rules = NonNullable<Cloudflare.Rulesets.PhaseUpdateParams['rules']>
type StoredRule = Rules[number] & { version?: string; last_updated?: string }

interface Settings {
  DOMAIN: string
  SITE_DOMAIN: string
  CMS_DOMAIN: string
  MEDIA_DOMAIN: string
  BLOCKS_CLOUDFLARE_API_TOKEN?: string
}

function readSettings() {
  if (!existsSync(ENV_FILE)) {
    throw new Error(
      '.env.docker is missing. It is not in git; copy it from where the site was created.',
    )
  }
  const source = readFileSync(ENV_FILE, 'utf8')
  const { DOMAIN } = parseEnv(source)
  if (!DOMAIN) throw new Error('Set DOMAIN in .env.docker first')
  const settings = parseEnv(source.replaceAll('${DOMAIN}', DOMAIN))
  return { ...settings, DOMAIN } as Settings
}

function writeSettings(values: Record<string, string>) {
  const lines = readFileSync(ENV_FILE, 'utf8').trimEnd().split('\n')
  for (const [name, value] of Object.entries(values)) {
    const active = lines.findIndex((line) => line.startsWith(`${name}=`))
    const index =
      active === -1
        ? lines.findIndex(
            (line) =>
              /^# ?/u.test(line) &&
              line.replace(/^# ?/u, '').startsWith(`${name}=`),
          )
        : active
    if (index === -1) lines.push(`${name}=${value}`)
    else lines[index] = `${name}=${value}`
  }
  writeFileSync(ENV_FILE, `${lines.join('\n')}\n`)
}

const headerIn = (name: string, values: string[]) =>
  `(${values.map((value) => `any(http.response.headers["${name}"][*] eq "${value}")`).join(' or ')})`

/** Rules that make pages and images eligible for Cloudflare's cache for as long as their Cache-Control allows, except while an editor previews drafts. */
export function cacheRules({ SITE_DOMAIN, MEDIA_DOMAIN }: Settings) {
  const site = `http.host eq "${SITE_DOMAIN}"`
  const previewing = PREVIEW_COOKIES.map(
    (cookie) => `http.cookie contains "${cookie}"`,
  ).join(' or ')
  return [
    {
      ref: `${REF_PREFIX}site`,
      description: 'rblocks: store site responses as long as they allow',
      expression: `(${site})`,
      action: 'set_cache_settings',
      action_parameters: RESPECT_ORIGIN,
    },
    {
      ref: `${REF_PREFIX}preview`,
      description: 'rblocks: editors who preview drafts always reach the site',
      expression: `(${site} and (${previewing}))`,
      action: 'set_cache_settings',
      action_parameters: { cache: false },
    },
    {
      ref: `${REF_PREFIX}router`,
      description:
        'rblocks: only the Next.js router reads responses stored for its requests',
      expression: `(${site} and any(http.request.uri.args.names[*] eq "_rsc") and not any(http.request.headers["rsc"][*] eq "1"))`,
      action: 'set_cache_settings',
      action_parameters: { cache: false },
    },
    {
      ref: `${REF_PREFIX}media`,
      description: 'rblocks: store images; their addresses change with them',
      expression: `(http.host eq "${MEDIA_DOMAIN}")`,
      action: 'set_cache_settings',
      action_parameters: RESPECT_ORIGIN,
    },
  ] satisfies Rules
}

/** A rule that keeps Cloudflare from storing any site response that lacks the site's cache tags, since no purge could reach it, or that Next.js served stale. Build files never change, so they stay. */
export function responseRules({ SITE_DOMAIN }: Settings) {
  const purgeable = `${headerIn(CDN_MARKER, [CDN_MARKER_VALUE])} and ${headerIn('x-nextjs-cache', FRESH_IN_NEXT)}`
  return [
    {
      ref: `${REF_PREFIX}untagged`,
      description: 'rblocks: store nothing the site did not tag',
      expression: `(http.host eq "${SITE_DOMAIN}" and not starts_with(http.request.uri.path, "/_next/static/") and not (${purgeable}))`,
      action: 'set_cache_control',
      action_parameters: {
        'no-store': { operation: 'set', cloudflare_only: true },
      },
    },
  ] satisfies Rules
}

const proxiedHosts = ({
  DOMAIN,
  SITE_DOMAIN,
  MEDIA_DOMAIN,
}: Pick<Settings, 'DOMAIN' | 'SITE_DOMAIN' | 'MEDIA_DOMAIN'>) => [
  ...new Set([DOMAIN, SITE_DOMAIN, MEDIA_DOMAIN]),
]

/** A rule that makes Cloudflare check the server's certificate and leave email addresses in pages alone, on the hosts it proxies to the server only. */
export function configRules({ DOMAIN, SITE_DOMAIN, MEDIA_DOMAIN }: Settings) {
  const hosts = proxiedHosts({ DOMAIN, SITE_DOMAIN, MEDIA_DOMAIN })
  return [
    {
      ref: `${REF_PREFIX}origin`,
      description:
        'rblocks: check the server certificate, keep email addresses in pages',
      expression: `(http.host in {${hosts.map((host) => `"${host}"`).join(' ')}})`,
      action: 'set_config',
      action_parameters: { ssl: 'strict', email_obfuscation: false },
    },
  ] satisfies Rules
}

/** The zone that holds `domain`: the domain itself or the nearest parent that is a zone. */
export async function zoneOf(client: Cloudflare, domain: string) {
  const labels = domain.split('.')
  const candidates = labels
    .slice(0, -1)
    .map((_, index) => labels.slice(index).join('.'))
  const found = await Promise.all(
    candidates.map(async (name) => (await client.zones.list({ name })).result),
  )
  const zone = found.flat()[0]
  if (!zone) {
    throw new Error(
      `No zone this token can read holds ${domain}. Add the domain to Cloudflare first, and give the token Zone Read for it.`,
    )
  }
  return zone.id
}

async function currentRules(
  client: Cloudflare,
  zone: string,
  phase: Phase,
): Promise<StoredRule[]> {
  try {
    const ruleset = await client.rulesets.phases.get(phase, { zone_id: zone })
    const rules = ruleset && 'rules' in ruleset ? ruleset.rules : undefined
    return (rules ?? []) as StoredRule[]
  } catch (error) {
    if (error instanceof NotFoundError) return []
    throw error
  }
}

async function withOurRules(
  client: Cloudflare,
  zone: string,
  phase: Phase,
  rules: Rules,
) {
  const kept = (await currentRules(client, zone, phase))
    .filter(({ ref }) => !ref?.startsWith(REF_PREFIX))
    .map(
      ({ version: _version, last_updated: _updated, ...rule }) => rule,
    ) as Rules
  return () =>
    client.rulesets.phases.update(phase, {
      zone_id: zone,
      rules: [...kept, ...rules],
    })
}

const POINTING = new Set(['A', 'AAAA', 'CNAME'])

async function pointRecord(
  client: Cloudflare,
  zone: string,
  record: {
    name: string
    type: 'A' | 'AAAA'
    content: string
    proxied: boolean
  },
) {
  const { result } = await client.dns.records.list({
    zone_id: zone,
    name: { exact: record.name },
  })
  const pointing = result.filter(({ type }) => POINTING.has(type))
  const kept = pointing.find(({ type }) => type === record.type)
  const replaced = pointing.filter((other) => other !== kept)
  const params = {
    ...record,
    zone_id: zone,
    ttl: 1,
    comment: 'rblocks',
  } as const
  return async () => {
    await Promise.all(
      replaced.map(async ({ id, type, content }) => {
        await client.dns.records.delete(id, { zone_id: zone })
        console.log(`Removed ${type} ${record.name} ${content ?? ''}`)
      }),
    )
    await (kept
      ? client.dns.records.edit(kept.id, params)
      : client.dns.records.create(params))
  }
}

export function pointDomains(
  client: Cloudflare,
  zone: string,
  settings: Settings,
  address: string,
) {
  const type = isIP(address) === 6 ? 'AAAA' : 'A'
  const records = [
    ...proxiedHosts(settings).map((name) => ({ name, proxied: true })),
    { name: settings.CMS_DOMAIN, proxied: false },
  ]
  return records.map(({ name, proxied }) =>
    pointRecord(client, zone, { name, type, content: address, proxied }),
  )
}

async function main([address = '']: string[]) {
  const apiToken = process.env['CLOUDFLARE_API_TOKEN']
  if (!apiToken || (address && !isIP(address))) throw new Error(USAGE)
  const settings = readSettings()
  const client = new Cloudflare({ apiToken })
  const zone = await zoneOf(client, settings.DOMAIN)
  const changes = await Promise.all([
    withOurRules(
      client,
      zone,
      'http_request_cache_settings',
      cacheRules(settings),
    ),
    withOurRules(
      client,
      zone,
      'http_response_cache_settings',
      responseRules(settings),
    ),
    withOurRules(client, zone, 'http_config_settings', configRules(settings)),
    ...(address ? pointDomains(client, zone, settings, address) : []),
  ])
  await Promise.all(changes.map((change) => change()))
  const purging = Boolean(settings.BLOCKS_CLOUDFLARE_API_TOKEN)
  writeSettings({
    BLOCKS_CLOUDFLARE_ZONE_ID: zone,
    ...(purging ? { BLOCKS_CDN: 'cloudflare' } : {}),
  })
  console.log(`Cloudflare stores the pages of ${settings.SITE_DOMAIN} now.`)
  if (!address) {
    console.log(
      `\nPoint ${settings.SITE_DOMAIN}, ${settings.DOMAIN} and ${settings.MEDIA_DOMAIN} at the site through Cloudflare (proxied), and ${settings.CMS_DOMAIN} directly (DNS only).`,
    )
  }
  console.log(
    purging
      ? '\nRun server:setup and deploy again, so the site starts purging what changes.'
      : `\nThe site cannot purge pages yet. Create a token at ${PURGE_TOKEN_URL}, set it as BLOCKS_CLOUDFLARE_API_TOKEN in .env.docker, and run cdn:setup again.`,
  )
}

if (import.meta.main) {
  try {
    await main(process.argv.slice(2))
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
