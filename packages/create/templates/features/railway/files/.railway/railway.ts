import type { BucketRegion, SourceConfig, VariableValue } from 'railway/iac'

import { execFile, execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv, promisify } from 'node:util'
import {
  bucket,
  defineRailway,
  github,
  image,
  postgres,
  preserve,
  ref,
  service,
} from 'railway/iac'

const BUCKET_REGIONS = {
  'us-west2': 'sjc',
  'us-east4-eqdc4a': 'iad',
  'europe-west4-drams3a': 'ams',
  'asia-southeast1-eqsg3a': 'sin',
} as const satisfies Record<string, BucketRegion>

type MailProvider = 'resend' | 'smtp' | 'none'

const APP_NAME = '{{APP_NAME}}'
const SITE_DOMAIN = '{{SITE_DOMAIN}}'
const CMS_DOMAIN = '{{CMS_DOMAIN}}'
const MEDIA_DOMAIN = '{{MEDIA_DOMAIN}}'
const REGION: keyof typeof BUCKET_REGIONS = '{{RAILWAY_REGION}}'
const MAIL_PROVIDER = '{{MAIL_PROVIDER}}' as MailProvider
const MAIL_DOMAIN: string = '{{MAIL_DOMAIN}}'
const BACKEND_REPLICAS: number = 1
const APP_REPLICAS: number = 1

const BACKEND_IMAGE = '{{BACKEND_IMAGE}}'
const IMGPROXY_IMAGE =
  'darthsim/imgproxy:v4.0.18@sha256:03aec6708216c3e017d7ad3fb08eba11d6b83be65556262f8d6cd72803fefeb6'
const VALKEY_IMAGE =
  'valkey/valkey:9.1.3-alpine@sha256:bf09d58e96d6b4524a15396b65b242bbe18beebbcc15a04d8ee75ddac62fae0b'
const OAUTH_CLIENT_ID = '{{OAUTH_CLIENT_ID}}'
const MCP_CLIENT_ID = '{{APP_NAME}}-mcp'

const APP_PORT = 3000
const BACKEND_PORT = 9005
const IMGPROXY_PORT = 8080
const MAIL_SMTP_PORT = 2525
const MAIL_HEALTH_PORT = 8080
const VALKEY_PORT = 6379
const BACKEND_DRAINING_SECONDS = 30

export const PUBLIC_DOMAINS = [
  { service: 'app', domain: SITE_DOMAIN, port: APP_PORT },
  { service: 'backend', domain: CMS_DOMAIN, port: BACKEND_PORT },
  { service: 'imgproxy', domain: MEDIA_DOMAIN, port: IMGPROXY_PORT },
] as const

const execFileAsync = promisify(execFile)

async function listDomains(name: string, environment?: string) {
  const args = ['domain', 'list', '--service', name, '--json']
  if (environment) args.push('--environment', environment)
  try {
    const { stdout } = await execFileAsync('railway', args)
    const { domains } = JSON.parse(stdout) as { domains: { domain: string }[] }
    return domains.map((entry) => entry.domain)
  } catch (error) {
    const { stderr = '' } = error as { stderr?: string }
    const missing = [`Service '${name}' not found`, 'Project has no services']
    if (missing.some((message) => stderr.includes(message))) return null
    throw error
  }
}

export async function registeredDomains(environment?: string) {
  const listed = await Promise.all(
    PUBLIC_DOMAINS.map((entry) => listDomains(entry.service, environment)),
  )
  return new Set(listed.flatMap((domains) => domains ?? []))
}

const projectFile = (file: string) => new URL(`../${file}`, import.meta.url)

const readEnvFile = (file: string) =>
  existsSync(projectFile(file))
    ? parseEnv(readFileSync(projectFile(file), 'utf8'))
    : {}

const secrets = readEnvFile('.env.railway')

const configured = (name: string) => secrets[name] ?? process.env[name]

function secret(name: string) {
  const value = configured(name)
  return value ? { value, preserveExisting: true } : preserve()
}

const sameService = (name: string) => '${{' + name + '}}'

const databaseUrl = (role: string, password: string) =>
  `postgres://${role}:${sameService(password)}@postgres.railway.internal:5432/rblocks`

function githubRepository() {
  const override = process.env['RAILWAY_GITHUB_REPO']
  if (override) return override
  let origin: string
  try {
    origin = execFileSync('git', ['remote', 'get-url', 'origin'], {
      encoding: 'utf8',
    }).trim()
  } catch (error) {
    throw new Error(
      'Push the repository to GitHub first (there is no "origin" remote), or set RAILWAY_GITHUB_REPO=owner/name',
      { cause: error },
    )
  }
  const repository = /github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/u.exec(
    origin,
  )?.[1]
  if (!repository) {
    throw new Error(
      `origin (${origin}) is not a GitHub repository; set RAILWAY_GITHUB_REPO=owner/name`,
    )
  }
  return repository
}

function sharedDomain(site: string, cms: string) {
  const cmsLabels = cms.split('.').toReversed()
  const shared: string[] = []
  for (const [index, label] of site.split('.').toReversed().entries()) {
    if (label !== cmsLabels[index]) break
    shared.push(label)
  }
  if (shared.length < 2) {
    throw new Error(
      `${site} and ${cms} must share a domain (for example www.example.com and cms.example.com), or the editor cannot sign in`,
    )
  }
  return shared.toReversed().join('.')
}

function registryCredentials() {
  const username = configured('GHCR_USERNAME')
  const password = configured('GHCR_TOKEN')
  return username && password
    ? { registryCredentials: { username, password } }
    : undefined
}

const APP_FLAGS = [
  'BLOCKS_EDITOR_SW',
  'BLOCKS_SCHEMA_SYNC',
  'BLOCKS_CACHE_INVALIDATION',
] as const

function appFlags() {
  const example = readEnvFile('.env.example')
  return Object.fromEntries(
    APP_FLAGS.flatMap((name) => {
      const value = example[name]
      return value ? [[name, value]] : []
    }),
  )
}

const watermark = readFileSync(projectFile('watermarks/ai-white.svg')).toString(
  'base64',
)

const domain = sharedDomain(SITE_DOMAIN, CMS_DOMAIN)
const mailDomain = MAIL_DOMAIN || domain
const site = `https://${SITE_DOMAIN}`
const cms = `https://${CMS_DOMAIN}`
const authIssuer = `${cms}/api/auth`
const mcpResource = `${site}/api/rblocks/mcp`
const backendInternal = `backend.railway.internal:${BACKEND_PORT}`
const regions = { [REGION]: 1 }
const tracing = { enabled: true, autoInstrumentation: false }
const telemetry = {
  LOG_FORMAT: 'json',
  OTEL_METRICS_EXPORTER: 'none',
  OTEL_LOGS_EXPORTER: 'none',
  RBLOCKS_TRACE_INPUTS: 'false',
}

const SMTP_VARIABLES = [
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_SECURE',
  'SMTP_USER',
  'SMTP_PASSWORD',
]

function mailSetup(repository: SourceConfig) {
  if (MAIL_PROVIDER === 'smtp') {
    const env: Record<string, VariableValue> = Object.fromEntries(
      SMTP_VARIABLES.map((name) => [name, preserve()]),
    )
    return { resources: [], env }
  }
  if (MAIL_PROVIDER !== 'resend') return { resources: [], env: {} }
  const gateway = service('mail', {
    source: repository,
    build: {
      builder: 'DOCKERFILE',
      dockerfilePath: 'deploy/mail/Dockerfile',
      watchPatterns: ['/deploy/mail/**'],
    },
    regions,
    healthcheck: '/health',
    env: {
      PORT: String(MAIL_HEALTH_PORT),
      SMTP_LISTEN_ADDR: `:${MAIL_SMTP_PORT}`,
      SMTP_USER: 'rblocks',
      SMTP_PASS: secret('MAIL_SMTP_PASSWORD'),
      ALLOWED_FROM_DOMAINS: mailDomain,
      RESEND_API_KEY: secret('RESEND_API_KEY'),
    },
  })
  return {
    resources: [gateway],
    env: {
      SMTP_HOST: gateway.env.RAILWAY_PRIVATE_DOMAIN,
      SMTP_PORT: String(MAIL_SMTP_PORT),
      SMTP_SECURE: 'false',
      SMTP_USER: gateway.env.SMTP_USER,
      SMTP_PASSWORD: gateway.env.SMTP_PASS,
    },
  }
}

async function valkeyPassword(environment?: string) {
  if (
    configured('VALKEY_PASSWORD') ||
    (await listDomains('valkey', environment))
  ) {
    return secret('VALKEY_PASSWORD')
  }
  throw new Error(
    'Set VALKEY_PASSWORD in .env.railway, for example to the output of `openssl rand -hex 24`, before the first apply with more than one replica.',
  )
}

async function sharedState(environment?: string) {
  const none: Record<string, VariableValue> = {}
  if (Math.max(BACKEND_REPLICAS, APP_REPLICAS) === 1) {
    return { resources: [], backend: none, app: none }
  }
  const password = sameService('VALKEY_PASSWORD')
  const valkey = service('valkey', {
    source: image(VALKEY_IMAGE),
    regions,
    env: {
      VALKEY_PASSWORD: await valkeyPassword(environment),
      VALKEY_EXTRA_FLAGS: `--requirepass ${password} --save --appendonly no`,
      REDIS_URL: `redis://default:${password}@${sameService('RAILWAY_PRIVATE_DOMAIN')}:${VALKEY_PORT}?family=0`,
    },
  })
  return {
    resources: [valkey],
    backend: BACKEND_REPLICAS > 1 ? { REDIS_URL: valkey.env.REDIS_URL } : none,
    app: APP_REPLICAS > 1 ? { BLOCKS_REDIS_URL: valkey.env.REDIS_URL } : none,
  }
}

export default defineRailway(async (ctx, project) => {
  const registered = await registeredDomains(ctx.environmentId)
  const publicDomain = (hostname: string, port: number) =>
    registered.has(hostname) ? [{ domain: hostname, port }] : undefined

  const repository = github(githubRepository(), {
    branch: process.env['RAILWAY_GITHUB_BRANCH'] ?? 'main',
  })

  const database = postgres('postgres', { region: REGION })

  const media = bucket('media', { region: BUCKET_REGIONS[REGION] })

  const imgproxy = service('imgproxy', {
    source: image(IMGPROXY_IMAGE),
    regions,
    healthcheck: '/health',
    domains: publicDomain(MEDIA_DOMAIN, IMGPROXY_PORT),
    cdn: registered.has(MEDIA_DOMAIN)
      ? { enabled: true, purgeOnDeploy: 'off' }
      : undefined,
    env: {
      PORT: String(IMGPROXY_PORT),
      IMGPROXY_BIND: `:${IMGPROXY_PORT}`,
      IMGPROXY_KEY: secret('IMGPROXY_KEY'),
      IMGPROXY_SALT: secret('IMGPROXY_SALT'),
      IMGPROXY_USE_S3: 'true',
      IMGPROXY_S3_ENDPOINT: ref(media, 'ENDPOINT'),
      IMGPROXY_S3_ENDPOINT_USE_PATH_STYLE: 'false',
      AWS_REGION: ref(media, 'REGION'),
      AWS_ACCESS_KEY_ID: ref(media, 'ACCESS_KEY_ID'),
      AWS_SECRET_ACCESS_KEY: ref(media, 'SECRET_ACCESS_KEY'),
      IMGPROXY_ALLOWED_SOURCES: 's3://',
      IMGPROXY_S3_ALLOWED_BUCKETS: ref(media, 'BUCKET'),
      IMGPROXY_SANITIZE_SVG: 'true',
      IMGPROXY_MAX_ANIMATION_FRAMES: '100',
      IMGPROXY_MAX_SRC_FILE_SIZE: '52428800',
      IMGPROXY_USE_ETAG: 'true',
      IMGPROXY_WATERMARK_DATA: watermark,
    },
  })

  const mail = mailSetup(repository)
  const shared = await sharedState(ctx.environmentId)

  const backend = service('backend', {
    source: image(BACKEND_IMAGE),
    deploy: {
      ...registryCredentials(),
      drainingSeconds: BACKEND_DRAINING_SECONDS,
    },
    regions: { [REGION]: BACKEND_REPLICAS },
    preDeploy: 'rblocks provision',
    healthcheck: '/healthz',
    domains: publicDomain(CMS_DOMAIN, BACKEND_PORT),
    tracing,
    env: {
      PORT: String(BACKEND_PORT),
      TRUSTED_ORIGINS: JSON.stringify([site]),
      PREVIEW_ORIGINS: JSON.stringify([site]),
      ALLOWED_HOSTS: JSON.stringify([CMS_DOMAIN]),
      TRUSTED_PROXY_HEADERS: 'true',
      CLIENT_IP_HEADERS: JSON.stringify(['x-real-ip']),
      DB_OWNER_PASSWORD: secret('DB_OWNER_PASSWORD'),
      DB_ROLE_CLIENT_PASSWORD: secret('DB_ROLE_CLIENT_PASSWORD'),
      DATABASE_URL: databaseUrl('rblocks_client', 'DB_ROLE_CLIENT_PASSWORD'),
      OWNER_DATABASE_URL: databaseUrl('rblocks_owner', 'DB_OWNER_PASSWORD'),
      PROVISION_SUPERUSER_DATABASE_URL: database.env.DATABASE_URL,
      DB_ROLE_USER: 'app_user',
      DB_ROLE_ANON: 'app_anon',
      DB_ROLE_CLIENT: 'rblocks_client',
      AUTH_ISSUER: authIssuer,
      AUTH_AUDIENCE: cms,
      APP_URL: `${site}/rblocks/editor`,
      MCP_RESOURCES: JSON.stringify([mcpResource]),
      PASSKEY_RP_ID: domain,
      PASSKEY_ORIGINS: JSON.stringify([site, cms]),
      BETTER_AUTH_SECRET: secret('BETTER_AUTH_SECRET'),
      S3_ENDPOINT: ref(media, 'ENDPOINT'),
      S3_REGION: ref(media, 'REGION'),
      S3_BUCKET: ref(media, 'BUCKET'),
      S3_ACCESS_KEY_ID: ref(media, 'ACCESS_KEY_ID'),
      S3_SECRET_ACCESS_KEY: ref(media, 'SECRET_ACCESS_KEY'),
      S3_FORCE_PATH_STYLE: 'false',
      IMGPROXY_URL: `https://${MEDIA_DOMAIN}`,
      IMGPROXY_INTERNAL_URL: `http://imgproxy.railway.internal:${IMGPROXY_PORT}`,
      IMGPROXY_KEY: imgproxy.env.IMGPROXY_KEY,
      IMGPROXY_SALT: imgproxy.env.IMGPROXY_SALT,
      ASSET_WATERMARK_ENABLED: 'true',
      APP_NAME,
      EMAIL_FROM: `${APP_NAME} <no-reply@${mailDomain}>`,
      ...mail.env,
      ...shared.backend,
      ANTHROPIC_API_KEY: preserve(),
      PROVISION_ADMIN_EMAIL: secret('PROVISION_ADMIN_EMAIL'),
      PROVISION_ADMIN_PASSWORD: secret('PROVISION_ADMIN_PASSWORD'),
      BLOCKS_OAUTH_CLIENT_ID: OAUTH_CLIENT_ID,
      BLOCKS_OAUTH_CLIENT_SECRET: secret('BLOCKS_OAUTH_CLIENT_SECRET'),
      BLOCKS_MCP_CLIENT_ID: MCP_CLIENT_ID,
      BLOCKS_MCP_CLIENT_SECRET: secret('BLOCKS_MCP_CLIENT_SECRET'),
      BLOCKS_NATIVE_CLIENT_ID:
        configured('BLOCKS_NATIVE_CLIENT_ID') || preserve(),
      ...telemetry,
      RBLOCKS_CLI_LOG_FORMAT: telemetry.LOG_FORMAT,
    },
  })

  const app = service('app', {
    source: repository,
    build: {
      builder: 'DOCKERFILE',
      dockerfilePath: 'deploy/site/Dockerfile',
    },
    regions: { [REGION]: APP_REPLICAS },
    healthcheck: '/healthz',
    domains: publicDomain(SITE_DOMAIN, APP_PORT),
    tracing,
    env: {
      PORT: String(APP_PORT),
      BLOCKS_BASE_URL: cms,
      BLOCKS_AUTH_ISSUER: authIssuer,
      BLOCKS_GRAPHQL_URL: `http://${backendInternal}/api/graphql`,
      BLOCKS_AUTH_URL: `http://${backendInternal}/api/auth`,
      BLOCKS_COLLAB_URL: `ws://${backendInternal}/api/collaboration`,
      BLOCKS_SELF_URL: site,
      BLOCKS_MCP_RESOURCE: mcpResource,
      BLOCKS_OAUTH_CLIENT_ID: backend.env.BLOCKS_OAUTH_CLIENT_ID,
      BLOCKS_OAUTH_CLIENT_SECRET: backend.env.BLOCKS_OAUTH_CLIENT_SECRET,
      BLOCKS_MCP_CLIENT_ID: backend.env.BLOCKS_MCP_CLIENT_ID,
      BLOCKS_MCP_CLIENT_SECRET: backend.env.BLOCKS_MCP_CLIENT_SECRET,
      BLOCKS_NATIVE_CLIENT_ID: backend.env.BLOCKS_NATIVE_CLIENT_ID,
      BLOCKS_MCP_APP_SECRET: secret('BLOCKS_MCP_APP_SECRET'),
      BLOCKS_REVALIDATE_SECRET: secret('BLOCKS_REVALIDATE_SECRET'),
      BLOCKS_PREVIEW_SECRET: secret('BLOCKS_PREVIEW_SECRET'),
      NPM_TOKEN: secret('NPM_TOKEN'),
      ...shared.app,
      ...appFlags(),
      ...telemetry,
    },
  })

  return project(APP_NAME, {
    resources: [
      database,
      media,
      imgproxy,
      ...mail.resources,
      ...shared.resources,
      backend,
      app,
    ],
  })
})
