import { describe, expect, test } from 'vitest'

import { resolvePaths } from './paths.js'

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
      editor: '/rblocks/editor',
      mcpApp: '/rblocks/mcp-app',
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
