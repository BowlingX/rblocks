import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

import { templatesDir } from './templates.ts'
import { packageDir } from './versions.ts'

type Ranges = Record<string, string>

interface Manifest {
  dependencies?: Ranges
  devDependencies?: Ranges
  packageJson?: Manifest
}

function readManifest(file: string): Manifest {
  return JSON.parse(readFileSync(file, 'utf8')) as Manifest
}

function readCatalogs() {
  const catalogs = execFileSync(
    'pnpm',
    ['config', 'get', 'catalogs', '--json'],
    { cwd: packageDir, encoding: 'utf8' },
  )
  return JSON.parse(catalogs) as Record<string, Ranges>
}

function resolveCatalogs(ranges: Ranges = {}) {
  const catalogs = readCatalogs()
  return Object.fromEntries(
    Object.entries(ranges).map(([name, range]) => {
      const [protocol, catalog] = range.split(':')
      return [
        name,
        protocol === 'catalog' ? catalogs[catalog || 'default']?.[name] : range,
      ]
    }),
  )
}

function pinnedRanges(manifest: Manifest) {
  return Object.entries({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  }).filter(([, range]) => !range.includes('{{'))
}

describe('template dependencies', () => {
  test('use the ranges @rblocks/create is developed and type-checked against', () => {
    const own = readManifest(path.join(packageDir, 'package.json'))
    const ownRanges = resolveCatalogs(own.devDependencies)
    const featuresDir = path.join(templatesDir, 'features')
    const manifests = [
      readManifest(path.join(templatesDir, 'next', 'package.json')),
      ...readdirSync(featuresDir).map(
        (name) =>
          readManifest(path.join(featuresDir, name, 'feature.json'))
            .packageJson ?? {},
      ),
    ]
    const pins = manifests.flatMap(pinnedRanges)
    expect(pins.length).toBeGreaterThan(0)
    const drift = pins.filter(([name, range]) => ownRanges[name] !== range)
    expect(drift).toEqual([])
  })
})
