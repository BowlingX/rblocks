import { describe, expect, test } from 'vitest'

import { type PackageJson, resolveHashSpecifier } from '../../nft-imports.ts'

// A wrong answer here silently drops files from the Docker image.
describe('resolveHashSpecifier', () => {
  const pkg: PackageJson = {
    imports: {
      '#lib/*.js': { default: './src/lib/*.js' },
      '#*': { default: './src/*/index.ts' },
      '#gql-types.js': { default: './src/gql/types.ts' },
      '#empty': {},
    },
  }

  test('an exact key wins over any pattern', () => {
    expect(resolveHashSpecifier(pkg, '#gql-types.js')).toBe(
      './src/gql/types.ts',
    )
  })

  test('the most specific pattern wins when several match', () => {
    expect(resolveHashSpecifier(pkg, '#lib/auth.js')).toBe('./src/lib/auth.js')
  })

  test('a bare specifier falls back to the catch-all pattern', () => {
    expect(resolveHashSpecifier(pkg, '#storage')).toBe('./src/storage/index.ts')
  })

  test('a key whose conditions name no usable target is skipped', () => {
    expect(resolveHashSpecifier({ imports: { '#empty': {} } }, '#empty')).toBe(
      null,
    )
  })

  test('conditions are read in order, and a package without imports resolves nothing', () => {
    const conditioned: PackageJson = {
      imports: { '#a': { node: './node.js', import: './import.js' } },
    }
    expect(resolveHashSpecifier(conditioned, '#a')).toBe('./import.js')
    expect(resolveHashSpecifier({}, '#a')).toBe(null)
  })

  test('a specifier too short to fill the pattern does not match', () => {
    const edge: PackageJson = { imports: { '#ab*cd': { default: './*.js' } } }
    expect(resolveHashSpecifier(edge, '#abcd')).toBe('./.js')
    expect(resolveHashSpecifier(edge, '#ab')).toBe(null)
    expect(resolveHashSpecifier(edge, '#axcd')).toBe(null)
  })
})
