import {
  CDN_MARKER,
  CDN_MARKER_VALUE,
  PREVIEW_COOKIES,
} from '@rblocks/next/cdn'
import Cloudflare, { NotFoundError } from 'cloudflare'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseEnv } from 'node:util'

const USAGE = `Usage: CLOUDFLARE_API_TOKEN=<token> cdn:setup

Puts the site behind Cloudflare, in the zone of DOMAIN from .env.docker: a
Cloudflare Tunnel, whose token it writes to .env.docker, cache rules that store
pages and images but never what editors preview, a rule that stores nothing the
site did not tag, and configuration rules for the site's hosts.

Once the server is connected to the tunnel, it points the site, the media host,
the backend and, when the site is DOMAIN or www.DOMAIN, DOMAIN itself at the
tunnel, replacing their other A, AAAA and CNAME records, and sets
INGRESS=tunnel. Run it again after changing the domains.

The token needs Zone Read, DNS Edit, Cache Rules Edit and Config Rules Edit for
the zone, and Cloudflare Tunnel Edit for the account. It is not stored.`

const ENV_FILE = path.resolve(import.meta.dirname, '../../.env.docker')
const PURGE_TOKEN_URL =
  'https://dash.cloudflare.com/profile/api-tokens (Create Token, Custom token, permission Zone / Cache Purge / Purge, for this zone only)'
const RESPECT_ORIGIN = {
  cache: true,
  edge_ttl: { mode: 'respect_origin' },
  browser_ttl: { mode: 'respect_origin' },
} as const
const MEDIA_EDGE_TTL = 86_400
const FRESH_IN_NEXT = ['HIT', 'MISS', 'REVALIDATED']
const CONNECTED = new Set(['healthy', 'degraded'])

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
  TUNNEL_PORT?: string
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

const refPrefix = ({ SITE_DOMAIN }: Settings) => `rblocks_${SITE_DOMAIN}_`

export function cacheRules(settings: Settings) {
  const { SITE_DOMAIN, MEDIA_DOMAIN } = settings
  const ref = refPrefix(settings)
  const site = `http.host eq "${SITE_DOMAIN}"`
  const previewing = PREVIEW_COOKIES.map(
    (cookie) => `http.cookie contains "${cookie}"`,
  ).join(' or ')
  return [
    {
      ref: `${ref}site`,
      description: 'rblocks: store site responses as long as they allow',
      expression: `(${site})`,
      action: 'set_cache_settings',
      action_parameters: RESPECT_ORIGIN,
    },
    {
      ref: `${ref}preview`,
      description: 'rblocks: editors who preview drafts always reach the site',
      expression: `(${site} and (${previewing}))`,
      action: 'set_cache_settings',
      action_parameters: { cache: false },
    },
    {
      ref: `${ref}router`,
      description:
        'rblocks: only the Next.js router reads responses stored for its requests',
      expression: `(${site} and any(http.request.uri.args.names[*] eq "_rsc") and not any(http.request.headers["rsc"][*] eq "1"))`,
      action: 'set_cache_settings',
      action_parameters: { cache: false },
    },
    {
      ref: `${ref}cms`,
      description: 'rblocks: the backend always answers itself',
      expression: `(http.host eq "${settings.CMS_DOMAIN}")`,
      action: 'set_cache_settings',
      action_parameters: { cache: false },
    },
    {
      ref: `${ref}media`,
      description:
        'rblocks: store images for a day, so deleted ones do not stay',
      expression: `(http.host eq "${MEDIA_DOMAIN}")`,
      action: 'set_cache_settings',
      action_parameters: {
        ...RESPECT_ORIGIN,
        edge_ttl: { mode: 'override_origin', default: MEDIA_EDGE_TTL },
      },
    },
  ] satisfies Rules
}

export function responseRules(settings: Settings) {
  const purgeable = `${headerIn(CDN_MARKER, [CDN_MARKER_VALUE])} and ${headerIn('x-nextjs-cache', FRESH_IN_NEXT)}`
  return [
    {
      ref: `${refPrefix(settings)}untagged`,
      description: 'rblocks: store nothing the site did not tag',
      expression: `(http.host eq "${settings.SITE_DOMAIN}" and not starts_with(http.request.uri.path, "/_next/static/") and not (${purgeable}))`,
      action: 'set_cache_control',
      action_parameters: {
        'no-store': { operation: 'set', cloudflare_only: true },
      },
    },
  ] satisfies Rules
}

function proxiedHosts({ DOMAIN, SITE_DOMAIN, MEDIA_DOMAIN }: Settings) {
  const ownsDomain = [DOMAIN, `www.${DOMAIN}`].includes(SITE_DOMAIN)
  return [
    ...new Set([...(ownsDomain ? [DOMAIN] : []), SITE_DOMAIN, MEDIA_DOMAIN]),
  ]
}

export function configRules(settings: Settings) {
  const { SITE_DOMAIN, CMS_DOMAIN, MEDIA_DOMAIN } = settings
  const ref = refPrefix(settings)
  const hosts = proxiedHosts(settings)
  const apiPaths = ['/api/', '/.well-known/']
    .map((prefix) => `starts_with(http.request.uri.path, "${prefix}")`)
    .join(' or ')
  return [
    {
      ref: `${ref}pages`,
      description: 'rblocks: keep email addresses in pages',
      expression: `(http.host in {${hosts.map((host) => `"${host}"`).join(' ')}})`,
      action: 'set_config',
      action_parameters: { email_obfuscation: false },
    },
    {
      ref: `${ref}api`,
      description: 'rblocks: let apps, servers and link previews through',
      expression: `(http.host in {"${CMS_DOMAIN}" "${MEDIA_DOMAIN}"} or (http.host eq "${SITE_DOMAIN}" and (${apiPaths})))`,
      action: 'set_config',
      action_parameters: { bic: false },
    },
  ] satisfies Rules
}

/** The zone that holds `domain`, the domain itself or the nearest parent that is a zone, with its account. */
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
  return { id: zone.id, accountId: zone.account.id ?? '' }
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
  settings: Settings,
  [phase, rules]: [Phase, Rules],
) {
  const ours = refPrefix(settings)
  const kept = (await currentRules(client, zone, phase))
    .filter(({ ref }) => !ref?.startsWith(ours))
    .map(
      ({ version: _version, last_updated: _updated, ...rule }) => rule,
    ) as Rules
  return () =>
    client.rulesets.phases.update(phase, {
      zone_id: zone,
      rules: [...kept, ...rules],
    })
}

const tunnelHosts = (settings: Settings) => [
  ...new Set([...proxiedHosts(settings), settings.CMS_DOMAIN]),
]

/** The site's tunnel, which Cloudflare configures; created on the first run. */
export async function tunnelOf(
  client: Cloudflare,
  accountId: string,
  { SITE_DOMAIN }: Settings,
) {
  const tunnels = client.zeroTrust.tunnels.cloudflared
  const name = `rblocks-${SITE_DOMAIN}`
  const { result } = await tunnels.list({
    account_id: accountId,
    name,
    is_deleted: false,
  })
  return (
    result[0] ??
    (await tunnels.create({
      account_id: accountId,
      name,
      config_src: 'cloudflare',
    }))
  )
}

type Ingress =
  Cloudflare.ZeroTrust.Tunnels.Cloudflared.ConfigurationUpdateParams.Config.Ingress

/** Sends every host of the site to Caddy's tunnel port on the server. */
export function ingressOf(settings: Settings): Ingress[] {
  const service = `http://127.0.0.1:${settings.TUNNEL_PORT || '8081'}`
  return [
    ...tunnelHosts(settings).map((hostname) => ({ hostname, service })),
    { service: 'http_status:404' } as Ingress,
  ]
}

const POINTING = new Set(['A', 'AAAA', 'CNAME'])

async function pointRecord(
  client: Cloudflare,
  zone: string,
  name: string,
  target: string,
) {
  const { result } = await client.dns.records.list({
    zone_id: zone,
    name: { exact: name },
  })
  const pointing = result.filter(({ type }) => POINTING.has(type))
  const kept = pointing.find(({ type }) => type === 'CNAME')
  const record = {
    name,
    type: 'CNAME',
    content: target,
    proxied: true,
    ttl: 1,
    comment: 'rblocks',
  } as const
  return {
    replaced: pointing.filter((other) => other !== kept),
    patches: kept ? [{ id: kept.id, ...record }] : [],
    posts: kept ? [] : [record],
  }
}

/** Looks up the records of the site's hosts and returns the change that points them all at the tunnel, or none of them when it fails. */
export async function pointDomains(
  client: Cloudflare,
  zone: string,
  settings: Settings,
  tunnelId: string,
) {
  const target = `${tunnelId}.cfargotunnel.com`
  const changes = await Promise.all(
    tunnelHosts(settings).map((name) =>
      pointRecord(client, zone, name, target),
    ),
  )
  const replaced = changes.flatMap((change) => change.replaced)
  return async () => {
    await client.dns.records.batch({
      zone_id: zone,
      deletes: replaced.map(({ id }) => ({ id })),
      patches: changes.flatMap(({ patches }) => patches),
      posts: changes.flatMap(({ posts }) => posts),
    })
    for (const { type, name, content } of replaced) {
      console.log(`Removed ${type} ${name} ${content ?? ''}`)
    }
  }
}

function nextSteps(settings: Settings, connected: boolean) {
  const purging = Boolean(settings.BLOCKS_CLOUDFLARE_API_TOKEN)
  return [
    connected
      ? `${tunnelHosts(settings).join(', ')} point at the tunnel now. Run server:setup and deploy again, which closes the server's web ports.`
      : 'The server is not connected to the tunnel yet, so DNS stays as it is. Run server:setup and deploy, then run cdn:setup again to point the domains at the tunnel.',
    ...(purging
      ? []
      : [
          `The site cannot purge pages yet. Create a token at ${PURGE_TOKEN_URL}, set it as BLOCKS_CLOUDFLARE_API_TOKEN in .env.docker, and run cdn:setup again.`,
        ]),
  ]
}

async function main(args: string[]) {
  const apiToken = process.env['CLOUDFLARE_API_TOKEN']
  if (!apiToken || args.length > 0) throw new Error(USAGE)
  const settings = readSettings()
  const client = new Cloudflare({ apiToken })
  const zone = await zoneOf(client, settings.DOMAIN)
  const tunnel = await tunnelOf(client, zone.accountId, settings)
  const tunnelId = tunnel.id ?? ''
  const connected = CONNECTED.has(tunnel.status ?? '')
  const phases: [Phase, Rules][] = [
    ['http_request_cache_settings', cacheRules(settings)],
    ['http_response_cache_settings', responseRules(settings)],
    ['http_config_settings', configRules(settings)],
  ]
  const [point, ...changes] = await Promise.all([
    connected ? pointDomains(client, zone.id, settings, tunnelId) : undefined,
    ...phases.map((rules) => withOurRules(client, zone.id, settings, rules)),
  ])
  const [token] = await Promise.all([
    client.zeroTrust.tunnels.cloudflared.token.get(tunnelId, {
      account_id: zone.accountId,
    }),
    client.zeroTrust.tunnels.cloudflared.configurations.update(tunnelId, {
      account_id: zone.accountId,
      config: { ingress: ingressOf(settings) },
    }),
    ...changes.map((change) => change()),
  ])
  await point?.()
  writeSettings({
    BLOCKS_CLOUDFLARE_ZONE_ID: zone.id,
    CLOUDFLARE_TUNNEL_TOKEN: token,
    ...(connected ? { INGRESS: 'tunnel' } : {}),
    ...(settings.BLOCKS_CLOUDFLARE_API_TOKEN
      ? { BLOCKS_CDN: 'cloudflare' }
      : {}),
  })
  console.log(`Set up the tunnel and the rules for ${settings.SITE_DOMAIN}.`)
  for (const step of nextSteps(settings, connected)) console.log(`\n${step}`)
}

if (import.meta.main) {
  try {
    await main(process.argv.slice(2))
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
