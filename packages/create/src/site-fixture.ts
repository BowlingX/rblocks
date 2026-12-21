import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import type { ScaffoldOptions } from './scaffold.ts'

import { listFeatures, resolveFeatures } from './features.ts'
import { scaffold } from './scaffold.ts'
import { DEFAULT_PORTS } from './stack.ts'
import { templatesDir } from './templates.ts'

export const backendImage = 'ghcr.io/bowlingx/rblocks-backend:0.3.2'

export const available = listFeatures(path.join(templatesDir, 'features'))

export const featuresOf = (...names: string[]) =>
  resolveFeatures(names, available)

export const railwayInputs = {
  SITE_DOMAIN: 'www.example.com',
  CMS_DOMAIN: 'cms.example.com',
  MEDIA_DOMAIN: 'media.example.com',
  RAILWAY_REGION: 'us-east4-eqdc4a',
  MAIL_PROVIDER: 'resend',
  MAIL_DOMAIN: 'mail.example.com',
}

export function scaffoldSite(overrides: Partial<ScaffoldOptions> = {}) {
  const options: ScaffoldOptions = {
    dir: path.join(mkdtempSync(path.join(tmpdir(), 'site-')), 'my-site'),
    appName: 'my-site',
    adminEmail: 'me@example.com',
    oauthClientId: 'my-site-web',
    versions: { core: '0.3.0', next: '0.3.3', backend: '0.3.2' },
    secrets: {
      BETTER_AUTH_SECRET: 'auth-secret',
      POSTGRES_PASSWORD: 'pgpw',
    },
    backendImage,
    ports: DEFAULT_PORTS,
    features: [],
    inputs: {},
    packageManager: 'npm',
    ...overrides,
  }
  scaffold(options)
  return options.dir
}

export const readFile = (dir: string, file: string) =>
  readFileSync(path.join(dir, file), 'utf8')
