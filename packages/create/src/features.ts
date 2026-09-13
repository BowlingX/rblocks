import { UsageError } from '@rblocks/cli-kit'
import { cpSync, existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { z } from 'zod'

import { readJson, Strings } from './manifest.ts'

const FeatureManifest = z.object({
  name: z.string().min(1),
  label: z.string().min(1),
  packageJson: z.record(z.string(), z.unknown()).default({}),
  gitignore: z.array(z.string()).default([]),
  env: Strings.default({}),
  readme: z.string().optional(),
})

export interface Feature extends Omit<
  z.infer<typeof FeatureManifest>,
  'readme'
> {
  dir: string
  readme: string
}

function readFeature(dir: string): Feature {
  const { readme, ...manifest } = readJson(
    path.join(dir, 'feature.json'),
    FeatureManifest,
  )
  return {
    ...manifest,
    dir,
    readme: readme ? readFileSync(path.join(dir, readme), 'utf8') : '',
  }
}

export function listFeatures(featuresDir: string): Feature[] {
  if (!existsSync(featuresDir)) return []
  return readdirSync(featuresDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => readFeature(path.join(featuresDir, entry.name)))
    .toSorted((a, b) => a.name.localeCompare(b.name))
}

export function resolveFeatures(names: string[], available: Feature[]) {
  const availableNames = new Set(available.map((feature) => feature.name))
  const requested = new Set(names)
  const unknown = names.filter((name) => !availableNames.has(name))
  if (unknown.length > 0) {
    throw new UsageError(
      `Unknown feature(s): ${unknown.join(', ')}. Available: ${available.map((feature) => feature.name).join(', ') || 'none'}`,
    )
  }
  return available.filter((feature) => requested.has(feature.name))
}

export function copyFeatureFiles(feature: Feature, dir: string) {
  const files = path.join(feature.dir, 'files')
  if (existsSync(files)) cpSync(files, dir, { recursive: true })
}
