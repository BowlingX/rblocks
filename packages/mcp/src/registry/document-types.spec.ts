import { asset, link } from '@rblocks/core/fields'
import { symbolRef } from '@rblocks/core/schema'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { projectDocumentTypeRegistry } from './document-types.js'

const heroSchema = { type: 'hero', props: z.object({}) }

const registry = {
  page: {
    type: 'page',
    meta: z.object({
      title: z.string(),
      ogImageUrl: asset({ label: 'Open Graph Image' }),
      related: link(),
    }),
    externalFields: [],
  },
  landing: {
    type: 'landing',
    meta: z.object({}),
    allowedTypes: [heroSchema, symbolRef],
    externalFields: [],
  },
}

describe('projectDocumentTypeRegistry', () => {
  it('projects the metadata reference fields', () => {
    expect(projectDocumentTypeRegistry(registry)[0]?.references).toEqual([
      { path: 'ogImageUrl', kind: 'asset', multiple: false },
      { path: 'related', kind: 'link', multiple: false },
    ])
  })

  it('projects root allowedTypes to type strings, empty when absent', () => {
    const [page, landing] = projectDocumentTypeRegistry(registry)
    expect(page?.allowedTypes).toEqual([])
    expect(landing?.allowedTypes).toEqual(['hero', '$symbol-ref'])
  })

  it('stubs the reference definitions in metaSchema like a component does', () => {
    const defs = projectDocumentTypeRegistry(registry)[0]?.metaSchema[
      '$defs'
    ] as Record<string, { description?: string; properties?: object }>
    expect(defs['AssetReference']?.description).toContain('find_assets')
    expect(defs['AssetReference']?.properties ?? {}).not.toHaveProperty(
      '$asset',
    )
    expect(defs['LinkReference']?.description).toContain('find_documents')
  })
})
