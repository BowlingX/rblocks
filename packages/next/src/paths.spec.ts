import { describe, expect, test } from 'vitest'

import { isWellKnownPath, resolvePaths } from './paths.js'

describe('resolvePaths', () => {
  test('derives every mount from the two prefixes', () => {
    expect(resolvePaths()).toEqual({
      api: '/api/rblocks',
      pages: '/rblocks',
      mcp: '/api/rblocks/mcp',
      mcpAppVerify: '/api/rblocks/mcp-app/verify',
      revalidate: '/api/rblocks/revalidate',
      lookup: '/api/rblocks/lookup',
      preview: '/api/rblocks/preview',
      protectedResource: '/api/rblocks/oauth-protected-resource',
      discovery: '/api/rblocks/discovery',
      editor: '/rblocks/editor',
      mcpApp: '/rblocks/mcp-app',
      native: '/rblocks/native',
      editorManifest: '/rblocks/editor/manifest.webmanifest',
      reauthCallback: '/rblocks/editor/reauth',
    })
  })

  test('accepts custom prefixes and trims trailing slashes', () => {
    const paths = resolvePaths({ api: '/api/cms/', pages: '/cms' })
    expect(paths.mcp).toBe('/api/cms/mcp')
    expect(paths.preview).toBe('/api/cms/preview')
    expect(paths.editor).toBe('/cms/editor')
  })

  test('rejects prefixes without a leading slash', () => {
    expect(() => resolvePaths({ api: 'api' })).toThrow('must start with')
  })
})

describe('isWellKnownPath', () => {
  test('matches the rewritten documents and what is nested below the protected resource', () => {
    expect(isWellKnownPath('/.well-known/rblocks')).toBe(true)
    expect(isWellKnownPath('/.well-known/oauth-protected-resource')).toBe(true)
    expect(
      isWellKnownPath('/.well-known/oauth-protected-resource/api/rblocks/mcp'),
    ).toBe(true)
  })

  test('leaves other documents and lookalike paths alone', () => {
    expect(isWellKnownPath('/.well-known/rblocks/nested')).toBe(false)
    expect(isWellKnownPath('/.well-known/rblocksx')).toBe(false)
    expect(isWellKnownPath('/.well-known/openid-configuration')).toBe(false)
  })
})
