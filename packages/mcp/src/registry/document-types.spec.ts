import { asset, link } from '@rblocks/core/fields'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { projectDocumentTypeRegistry } from './document-types.js'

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
}

describe('projectDocumentTypeRegistry', () => {
  it('projects the metadata reference fields', () => {
    expect(projectDocumentTypeRegistry(registry)[0]?.references).toEqual([
      { path: 'ogImageUrl', kind: 'asset', multiple: false },
      { path: 'related', kind: 'link', multiple: false },
    ])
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
