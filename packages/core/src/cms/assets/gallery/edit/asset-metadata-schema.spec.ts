import type { UiSchema } from '@rjsf/utils'

import { createIntl } from 'react-intl'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import type { AssetGalleryAssetFragment } from '#gql/graphql.js'

import {
  buildAssetMetadataFormSchema,
  seedFormData,
  splitFormData,
} from './asset-metadata-schema.js'

const intl = createIntl({ locale: 'en' })

type ImageAssetData = Extract<
  AssetGalleryAssetFragment,
  { __typename?: 'ImageAsset' }
>

function asset(overrides: Partial<ImageAssetData> = {}): ImageAssetData {
  return {
    __typename: 'ImageAsset',
    rowId: 'asset-1',
    state: 'ready',
    classificationStatus: 'completed',
    category: 'image',
    contentType: 'image/jpeg',
    originalFilename: 'photo.jpg',
    sizeBytes: '2048',
    altText: null,
    tags: [],
    customMetadata: null,
    exif: null,
    createdAt: '2026-06-01T10:00:00Z',
    updatedAt: '2026-06-02T10:00:00Z',
    thumbnailUrl: null,
    previewUrl: null,
    downloadUrl: null,
    width: 1600,
    height: 900,
    thumbhash: null,
    ...overrides,
  }
}

describe('buildAssetMetadataFormSchema', () => {
  it('builds the built-in altText/tags schema with the tags custom control', () => {
    const { jsonSchema, uiSchema } = buildAssetMetadataFormSchema(intl)

    expect(Object.keys(jsonSchema.properties ?? {})).toEqual([
      'altText',
      'tags',
    ])
    expect(jsonSchema.properties?.['altText']).toMatchObject({
      type: 'string',
      title: 'Alternative text',
    })
    const tagsUi = uiSchema['tags'] as UiSchema
    expect(tagsUi['ui:widget']).toBe('CustomControlWidget')
    expect(tagsUi['ui:options']?.['controlName']).toBe('assetTags')
  })

  it('appends user schema fields after the built-in fields', () => {
    const { jsonSchema } = buildAssetMetadataFormSchema(
      intl,
      z.object({ credit: z.string().optional() }),
    )

    expect(Object.keys(jsonSchema.properties ?? {})).toEqual([
      'altText',
      'tags',
      'credit',
    ])
  })

  it('drops user schema keys colliding with built-in fields', () => {
    const { jsonSchema, uiSchema } = buildAssetMetadataFormSchema(
      intl,
      z.object({ altText: z.number(), tags: z.number() }),
    )

    expect(jsonSchema.properties?.['altText']).toMatchObject({
      type: 'string',
    })
    expect((uiSchema['tags'] as UiSchema)['ui:widget']).toBe(
      'CustomControlWidget',
    )
  })
})

describe('seedFormData', () => {
  it('replaces null fields with empty values', () => {
    expect(seedFormData(asset())).toEqual({ altText: '', tags: [] })
  })

  it('spreads plain-object custom metadata without built-in keys', () => {
    const seeded = seedFormData(
      asset({
        altText: 'A sunset',
        tags: ['sunset', 'beach'],
        customMetadata: { credit: 'Jane', altText: 'shadowed' },
      }),
    )
    expect(seeded).toEqual({
      altText: 'A sunset',
      tags: ['sunset', 'beach'],
      credit: 'Jane',
    })
  })

  it('ignores non-object custom metadata', () => {
    expect(seedFormData(asset({ customMetadata: 'legacy' }))).toEqual({
      altText: '',
      tags: [],
    })
    expect(seedFormData(asset({ customMetadata: ['legacy'] }))).toEqual({
      altText: '',
      tags: [],
    })
  })
})

describe('splitFormData', () => {
  it('routes non-built-in keys into customMetadata', () => {
    expect(
      splitFormData({
        altText: 'A sunset',
        tags: ['sunset'],
        credit: 'Jane',
        rating: 5,
      }),
    ).toEqual({
      altText: 'A sunset',
      tags: ['sunset'],
      customMetadata: { credit: 'Jane', rating: 5 },
    })
  })

  it('normalizes empty built-in values and drops undefined custom values', () => {
    expect(
      splitFormData({
        altText: '   ',
        tags: ['keep', '', 42, null],
        credit: undefined,
      }),
    ).toEqual({
      altText: null,
      tags: ['keep'],
      customMetadata: {},
    })
  })

  it('round-trips seeded data', () => {
    const source = asset({
      altText: 'A sunset',
      tags: ['sunset'],
      customMetadata: { credit: 'Jane' },
    })
    expect(splitFormData(seedFormData(source))).toEqual({
      altText: 'A sunset',
      tags: ['sunset'],
      customMetadata: { credit: 'Jane' },
    })
  })
})
