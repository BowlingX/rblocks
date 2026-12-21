import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import type { Feature, SiteNeed } from './features.ts'

import { relativeFiles } from './files.ts'
import { readTemplate } from './scaffold.ts'

interface Gap {
  file?: string
  manual?: string
}

const APP_DIRS = ['app', 'src/app']
const NEXT_CONFIGS = ['ts', 'mts', 'mjs', 'js'].map(
  (extension) => `next.config.${extension}`,
)
const HEALTH_ROUTE = /^(?:\([^/]+\)\/)*healthz\/route\.[jt]s$/u
const WATERMARK = 'watermarks/ai-white.svg'
const COMPOSE = 'compose.production.yaml'

const existingOf = (dir: string, names: string[]) =>
  names.find((name) => existsSync(path.join(dir, name)))

function healthRoute(dir: string): Gap {
  const appDir = existingOf(dir, APP_DIRS)
  if (appDir === undefined) return { manual: 'Answer /healthz with status 200' }
  const routes = relativeFiles(path.join(dir, appDir))
  return routes.some((file) => HEALTH_ROUTE.test(file))
    ? {}
    : { file: `${appDir}/healthz/route.ts` }
}

function standaloneOutput(dir: string): Gap {
  const config = existingOf(dir, NEXT_CONFIGS)
  const source = config ? readFileSync(path.join(dir, config), 'utf8') : ''
  if (source.includes('standalone')) return {}
  return {
    manual: `Set output: 'standalone' in ${config ?? 'next.config.ts'}; the Dockerfile copies that output`,
  }
}

function cdnSettings(dir: string): Gap {
  const compose = path.join(dir, COMPOSE)
  if (!existsSync(compose)) return {}
  return readFileSync(compose, 'utf8').includes('BLOCKS_CLOUDFLARE_API_TOKEN')
    ? {}
    : {
        manual: `Pass BLOCKS_CDN, BLOCKS_CLOUDFLARE_ZONE_ID and BLOCKS_CLOUDFLARE_API_TOKEN to the site in ${COMPOSE}, as the template does; without them, Cloudflare stores no pages`,
      }
}

const CHECKS: Record<SiteNeed, (dir: string) => Gap> = {
  'cdn-settings': cdnSettings,
  'health-route': healthRoute,
  'standalone-output': standaloneOutput,
  watermarks: (dir) =>
    existsSync(path.join(dir, WATERMARK)) ? {} : { file: WATERMARK },
}

const templateOf = (file: string) =>
  readTemplate(file.replace(/^app\//u, 'src/app/'))

export function unmetNeeds(dir: string, features: Feature[]) {
  const needs = new Set(features.flatMap((feature) => feature.needs))
  const gaps = [...needs].map((need) => CHECKS[need](dir))
  return {
    writes: gaps.flatMap(({ file }) =>
      file
        ? [{ file, contents: templateOf(file), change: 'new' as const }]
        : [],
    ),
    manual: gaps.flatMap(({ manual }) => manual ?? []),
  }
}
