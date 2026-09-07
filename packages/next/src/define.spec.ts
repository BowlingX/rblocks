import { afterEach, describe, expect, test, vi } from 'vitest'

import { defineTestApp } from './__fixtures__/app.js'

describe('defineApp', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('fills in the defaults', () => {
    const site = defineTestApp()
    expect(site.id).toBe('default')
    expect(site.homeSlug).toBe('index')
    expect(site.paths.mcp).toBe('/api/rblocks/mcp')
    expect(site.schemaRegistry).toEqual({})
    expect(site.mcpResource).toBe('http://localhost:3000/api/rblocks/mcp')
    expect(site.resolveDocumentHref({ slugPath: 'index' } as never)).toBe('/')
    expect(site.serviceWorker).toEqual({
      url: '/sw.js',
      scope: '/rblocks/editor',
      enabled: false,
    })
  })

  test('honours custom paths, home slug and the service worker mode', () => {
    vi.stubEnv('BLOCKS_EDITOR_SW', 'on')
    vi.stubEnv('BLOCKS_MCP_RESOURCE', 'https://cms.example/api/cms/mcp')
    const site = defineTestApp({
      paths: { api: '/api/cms', pages: '/cms' },
      homeSlug: 'home',
    })
    expect(site.paths.editor).toBe('/cms/editor')
    expect(site.homeSlug).toBe('home')
    expect(site.mcpResource).toBe('https://cms.example/api/cms/mcp')
    expect(site.serviceWorker).toEqual({
      url: '/sw.js',
      scope: '/cms/editor',
      enabled: true,
    })
  })

  test('enables the service worker in production mode only for production', () => {
    vi.stubEnv('BLOCKS_EDITOR_SW', 'production')
    expect(defineTestApp().serviceWorker.enabled).toBe(false)
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PHASE', 'phase-production-build')
    expect(defineTestApp().serviceWorker.enabled).toBe(true)
  })

  test('reports degraded renders to the console by default', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    defineTestApp().onDegraded('page "/x"', [])
    expect(error).toHaveBeenCalledWith('[rblocks] page "/x" degraded:', [])
  })
})
