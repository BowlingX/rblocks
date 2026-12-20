import { describe, expect, test } from 'vitest'

import { mergeManifest, mergePnpmWorkspace } from './manifest-merge.ts'
import { featuresOf } from './site-fixture.ts'

const worker = featuresOf('service-worker')
const template = '{"scripts":{"build":"next build"}}'

function merge(manifest: object, indent = 2) {
  const { contents, manual } = mergeManifest(
    `${JSON.stringify(manifest, null, indent)}\n`,
    template,
    worker,
  )
  return {
    contents,
    manual,
    manifest: JSON.parse(contents) as Record<string, Record<string, string>>,
  }
}

describe('mergeManifest', () => {
  test('extends a script that is still the template one', () => {
    const { manifest, manual } = merge({ scripts: { build: 'next build' } })
    expect(manifest['scripts']?.['build']).toContain('serwist build')
    expect(manual).toEqual([])
  })

  test('leaves a script of the site alone and says what is missing', () => {
    const { manifest, manual } = merge({
      scripts: { build: 'next build && ./after.sh' },
    })
    expect(manifest['scripts']).toEqual({ build: 'next build && ./after.sh' })
    expect(manual).toEqual([expect.stringContaining('"build" script')])
  })

  test('keeps the version of an installed dependency, wherever it is listed', () => {
    const { manifest } = merge({
      dependencies: { serwist: '9.0.0' },
      devDependencies: { zzz: '1.0.0', esbuild: '0.25.1' },
    })
    expect(manifest['dependencies']).toEqual({ serwist: '9.0.0' })
    expect(manifest['devDependencies']).toMatchObject({ esbuild: '0.25.1' })
    expect(manifest['devDependencies']).not.toHaveProperty('serwist')
    expect(Object.keys(manifest['devDependencies'] ?? {})).toEqual([
      '@serwist/cli',
      '@serwist/next',
      'esbuild',
      'zzz',
    ])
  })

  test('pins the package manager only when the site does not', () => {
    const pinned = (manifest: object) =>
      JSON.parse(
        mergeManifest(JSON.stringify(manifest), template, [], 'yarn@4.1.0')
          .contents,
      ) as Record<string, unknown>
    expect(pinned({})).toEqual({ packageManager: 'yarn@4.1.0' })
    expect(pinned({ packageManager: 'pnpm@10.0.0' })).toEqual({
      packageManager: 'pnpm@10.0.0',
    })
  })

  test('keeps the indentation and the other fields in their order', () => {
    const { contents, manifest } = merge({ name: 'site', private: true }, 4)
    expect(contents).toContain('\n    "name": "site"')
    expect(Object.keys(manifest).slice(0, 2)).toEqual(['name', 'private'])
  })
})

describe('mergePnpmWorkspace', () => {
  test('adds settings next to the existing ones and their comments', () => {
    const merged = mergePnpmWorkspace(
      '# ours\nallowBuilds:\n  sharp: true # images\n',
      worker,
    )
    expect(merged).toBe(
      '# ours\nallowBuilds:\n  sharp: true # images\n  esbuild: true\n',
    )
  })

  test('extends a list without repeating its items', () => {
    const [feature] = worker
    const lists = [{ ...feature!, pnpmWorkspace: { names: ['a', 'b'] } }]
    expect(mergePnpmWorkspace('names:\n  - a # ours\n', lists)).toBe(
      'names:\n  - a # ours\n  - b\n',
    )
    expect(mergePnpmWorkspace('names: [b, a]\n', lists)).toBe('names: [b, a]\n')
  })

  test('fills a setting that is there without a value', () => {
    expect(mergePnpmWorkspace('allowBuilds:\nother: 1\n', worker)).toBe(
      'allowBuilds:\n  esbuild: true\nother: 1\n',
    )
  })

  test.each(['allowBuilds: true\n', 'allowBuilds: [\n', '- list\n'])(
    'names the file when it cannot extend %j',
    (source) => {
      expect(() => mergePnpmWorkspace(source, worker)).toThrow(
        'pnpm-workspace.yaml cannot be extended',
      )
    },
  )

  test('starts an empty file and respects a decision already made', () => {
    expect(mergePnpmWorkspace('', worker)).toBe(
      'allowBuilds:\n  esbuild: true\n',
    )
    const refused = 'allowBuilds: { esbuild: false }\n'
    expect(mergePnpmWorkspace(refused, worker)).toBe(refused)
  })
})
