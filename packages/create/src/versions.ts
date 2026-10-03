import path from 'node:path'
import * as z from 'zod'

import { readJson } from './manifest.ts'

type Pinned = 'core' | 'next' | 'backend'

export type Versions = Record<Pinned, string>

const Versioned = z.object({ version: z.string() })

const OwnManifest = Versioned.extend({
  devDependencies: z.object({
    '@rblocks/core': z.string(),
    '@rblocks/next': z.string(),
    '@rblocks/backend': z.string(),
  }),
})

export const packageDir = path.join(import.meta.dirname, '..')

const BACKEND_IMAGE = 'ghcr.io/bowlingx/rblocks-backend'

export function ownVersion(dir = packageDir) {
  return readJson(path.join(dir, 'package.json'), Versioned).version
}

function pinnedVersion(dir: string, name: Pinned, spec: string) {
  if (!spec.startsWith('workspace:')) return spec
  return readJson(path.join(dir, '..', name, 'package.json'), Versioned).version
}

export function readVersions(dir = packageDir): Versions {
  const { devDependencies } = readJson(
    path.join(dir, 'package.json'),
    OwnManifest,
  )
  const pin = (name: Pinned) =>
    pinnedVersion(dir, name, devDependencies[`@rblocks/${name}`])
  return {
    core: pin('core'),
    next: pin('next'),
    backend: pin('backend'),
  }
}

export function backendImageFor(versions: Versions) {
  return `${BACKEND_IMAGE}:${versions.backend}`
}
