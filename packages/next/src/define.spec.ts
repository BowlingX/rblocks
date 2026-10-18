import { documentQuery } from '@rblocks/core/fields'
import { logger } from '@rblocks/core/logger'
import {
  defineCollection,
  defineComponent,
  defineDocument,
  defineLookup,
  defineLookupResolver,
  field,
} from '@rblocks/core/schema'
import { afterEach, describe, expect, test, vi } from 'vitest'
import * as z from 'zod'

import { defineTestApp, resolve } from './__fixtures__/app.js'
import { defineApp } from './define.js'

const hotels = defineLookup({ name: 'hotels', value: z.string() })
const seasons = defineLookup({
  name: 'seasons',
  value: z.string(),
  mode: 'list',
})
const hotelsResolver = defineLookupResolver(hotels, {
  search: async () => [],
  resolve: async () => [],
})
const offer = defineComponent({
  type: 'offer',
  props: field.object({
    target: field.discriminatedUnion('kind', [
      field.object({ kind: z.literal('hotel'), hotel: field.lookup(hotels) }),
      field.object({
        kind: z.literal('season'),
        season: field.lookup(seasons),
      }),
    ]),
  }),
})
const page = defineDocument({
  type: 'page',
  meta: field.object({ hotel: field.lookup(hotels) }),
})

describe('defineApp', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('fills in the defaults', () => {
    const site = defineTestApp()
    expect(site.id).toBe('default')
    expect(site.paths.mcp).toBe('/api/rblocks/mcp')
    expect(site.schemaRegistry).toEqual({})
    expect(site.mcpResource).toBe('http://localhost:3000/api/rblocks/mcp')
    expect(site.resolveDocumentHref).toBeUndefined()
    expect(site.serviceWorker).toEqual({
      url: '/sw.js',
      scope: '/rblocks/editor',
      enabled: false,
    })
  })

  test('honours custom paths and the service worker mode', () => {
    vi.stubEnv('BLOCKS_EDITOR_SW', 'on')
    vi.stubEnv('BLOCKS_MCP_RESOURCE', 'https://cms.example/api/cms/mcp')
    const site = defineTestApp({
      paths: { api: '/api/cms', pages: '/cms' },
    })
    expect(site.paths.editor).toBe('/cms/editor')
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

  test('logs degraded renders with structured context', () => {
    const error = vi.spyOn(logger, 'error').mockImplementation(() => {})
    defineTestApp().onDegraded('page "/x"', [])
    expect(error).toHaveBeenCalledWith(
      { scope: 'page "/x"', failures: [], component: 'render' },
      'Content degraded',
    )
  })

  test('registers lookups and refuses any the schemas use without a resolver', () => {
    expect(() =>
      defineTestApp({
        schemaRegistry: { offer },
        documentTypeRegistry: { page },
        lookups: [hotelsResolver],
      }),
    ).toThrow('"offer" field "target.season" uses lookup "seasons"')

    const site = defineTestApp({
      documentTypeRegistry: { page },
      lookups: [hotelsResolver],
    })
    expect(site.lookups.get('hotels')).toBe(hotelsResolver)
    expect(() => defineTestApp({ documentTypeRegistry: { page } })).toThrow(
      '"page meta" field "hotel" uses lookup "hotels"',
    )
  })

  test('refuses document fields naming types or meta fields the registry lacks', () => {
    const pageMeta = field.object({ description: field.string() })
    const pages = documentQuery({ page: pageMeta }, { fields: ['description'] })
    const subpages = defineComponent({
      type: 'subpages',
      props: field.object({ pages }),
    })
    expect(() =>
      defineTestApp({
        schemaRegistry: { subpages },
        documentTypeRegistry: {
          page: defineDocument({ type: 'page', meta: field.object({}) }),
        },
      }),
    ).toThrow('document type "page" has no meta field "description"')
    const kind = field.enum({ options: ['news', 'guide'], index: true })
    const byKind = defineComponent({
      type: 'byKind',
      props: field.object({
        pages: documentQuery(
          { page: field.object({ kind }) },
          { editable: { types: { page: { where: ['kind'] } } } },
        ),
      }),
    })
    expect(() =>
      defineTestApp({
        schemaRegistry: { byKind },
        documentTypeRegistry: {
          page: defineDocument({
            type: 'page',
            meta: field.object({
              kind: field.enum({ options: ['news', 'guide'] }),
            }),
          }),
        },
      }),
    ).toThrow('document type "page" does not index "kind"')
    expect(() => defineTestApp({ schemaRegistry: { subpages } })).toThrow(
      'document type "page" is not registered',
    )
  })

  test('derives the index spec and checks collection lookups at startup', () => {
    const posts = defineCollection({
      name: 'posts',
      titleField: 'title',
      fields: field.object({
        title: field.string(),
        hotel: field.lookup(hotels, { index: true }),
      }),
    })
    expect(() => defineTestApp({ collections: { posts } })).toThrow(
      '"posts collection" field "hotel" uses lookup "hotels"',
    )
    expect(() =>
      defineTestApp({
        collections: { blog: posts },
        lookups: [hotelsResolver],
      }),
    ).toThrow('register each collection under its name: "blog" holds "posts"')
    expect(() =>
      defineTestApp({
        documentTypeRegistry: {
          page: defineDocument({
            type: 'page',
            meta: field.object({ slug: field.string({ index: 'unique' }) }),
          }),
        },
      }),
    ).toThrow('Document type "page" field "slug": unique applies to collection')

    const site = defineTestApp({
      collections: { posts },
      lookups: [hotelsResolver],
    })
    expect(site.indexSpec.collections['posts']?.values).toHaveLength(1)
  })

  test('checks that registry keys name their component type', () => {
    expect(() => defineTestApp({ schemaRegistry: { wrong: offer } })).toThrow(
      'Register each component under its type: "wrong" holds "offer"',
    )
    expect(() =>
      defineApp({
        // @ts-expect-error -- a key must name its schema's type
        componentRegistry: { wrong: { schema: offer, component: () => null } },
        documentTypeRegistry: {},
        resolve,
      }),
    ).toThrow('"wrong" holds "offer"')
    expect(() =>
      defineTestApp({
        schemaRegistry: { offer },
        componentRegistry: { promo: { schema: offer, component: () => null } },
      }),
    ).toThrow('"promo" holds "offer"')
  })

  test('resolves registry factories with the default-locale catalog', () => {
    const assetMetadataSchema = field.object({})
    const site = defineTestApp({
      messages: { 'hero.label': 'Hero', 'posts.title': 'Title' },
      assetMetadataSchema: () => assetMetadataSchema,
      collections: ({ intl }) => ({
        posts: defineCollection({
          name: 'posts',
          titleField: 'title',
          fields: field.object({
            title: field.string({
              label: intl.formatMessage({ id: 'posts.title' }),
            }),
          }),
        }),
      }),
      componentRegistry: ({ intl }) => ({
        hero: {
          schema: defineComponent({
            type: 'hero',
            displayLabel: intl.formatMessage({ id: 'hero.label' }),
            props: field.object({}),
          }),
          component: () => null,
        },
      }),
    })
    expect(site.schemaRegistry['hero']?.displayLabel).toBe('Hero')
    expect(site.assetMetadataSchema).toBe(assetMetadataSchema)
    expect(site.indexSpec.collections['posts']?.dataSchema).toMatchObject({
      properties: { title: { title: 'Title' } },
    })
  })
})
