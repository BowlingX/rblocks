import type { UiSchema } from '@rjsf/utils'

import { createIntl } from 'react-intl'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import type { AssetGalleryAssetFragment } from '#gql/graphql.js'

import {
  buildAssetMetadataFormSchema,
  pendingChanges,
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
    revision: 1,
    category: 'image',
    contentType: 'image/jpeg',
    originalFilename: 'photo.jpg',
    sizeBytes: '2048',
    altText: null,
    tags: [],
    customMetadata: null,
    caption: null,
    watermark: false,
    watermarkPosition: null,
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
      'name',
      'altText',
      'caption',
      'tags',
    ])
    expect(jsonSchema.required).toEqual(['name'])
    expect(jsonSchema.properties?.['altText']).toMatchObject({
      type: 'string',
      title: 'Alternative text',
    })
    const tagsUi = uiSchema['tags'] as UiSchema
    expect(tagsUi['ui:widget']).toBe('CustomControlWidget')
    expect(tagsUi['ui:options']?.['controlName']).toBe('assetTags')
  })

  it('groups the user schema under its own Metadata object', () => {
    const { jsonSchema } = buildAssetMetadataFormSchema(intl, {
      userSchema: z.object({ credit: z.string().optional(), name: z.string() }),
    })

    expect(Object.keys(jsonSchema.properties ?? {})).toEqual([
      'name',
      'altText',
      'caption',
      'tags',
      'metadata',
    ])
    const group = jsonSchema.properties?.['metadata']
    expect(group).toMatchObject({ title: 'Metadata' })
    expect(
      Object.keys((typeof group === 'object' && group.properties) || {}),
    ).toEqual(['credit', 'name'])
  })

  it('adds no Metadata group for an empty user schema', () => {
    const { jsonSchema } = buildAssetMetadataFormSchema(intl, {
      userSchema: z.object({}),
    })
    expect(jsonSchema.properties).not.toHaveProperty('metadata')
  })
})

describe('seedFormData', () => {
  it('replaces null fields with empty values', () => {
    expect(seedFormData(asset(), 'photo')).toMatchObject({
      name: 'photo',
      altText: '',
      tags: [],
      metadata: {},
    })
  })

  it('keeps custom metadata apart from equally named built-in fields', () => {
    const seeded = seedFormData(
      asset({
        altText: 'A sunset',
        tags: ['sunset', 'beach'],
        customMetadata: { credit: 'Jane', altText: 'shadowed' },
      }),
      'photo',
    )
    expect(seeded).toMatchObject({
      altText: 'A sunset',
      tags: ['sunset', 'beach'],
      metadata: { credit: 'Jane', altText: 'shadowed' },
    })
  })

  it('ignores non-object custom metadata', () => {
    expect(
      seedFormData(asset({ customMetadata: 'legacy' }), 'photo'),
    ).toMatchObject({ metadata: {} })
    expect(
      seedFormData(asset({ customMetadata: ['legacy'] }), 'photo'),
    ).toMatchObject({ metadata: {} })
  })
})

describe('splitFormData', () => {
  it('reads customMetadata from the Metadata group', () => {
    expect(
      splitFormData({
        altText: 'A sunset',
        tags: ['sunset'],
        metadata: { credit: 'Jane', rating: 5 },
      }),
    ).toMatchObject({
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
        metadata: { credit: undefined },
      }),
    ).toMatchObject({
      altText: null,
      tags: ['keep'],
      customMetadata: {},
    })
  })

  it('round-trips seeded data', () => {
    const source = asset({
      altText: 'A sunset',
      caption: 'Dusk',
      watermark: true,
      watermarkPosition: 'se',
      tags: ['sunset'],
      customMetadata: { credit: 'Jane' },
    })
    expect(splitFormData(seedFormData(source, 'photo'))).toEqual({
      altText: 'A sunset',
      caption: 'Dusk',
      watermark: true,
      watermarkPosition: 'se',
      tags: ['sunset'],
      customMetadata: { credit: 'Jane' },
    })
  })
})

describe('pendingChanges', () => {
  const saved = seedFormData(
    asset({ customMetadata: { credit: 'Jane' } }),
    'photo',
  )

  it('reports nothing for untouched or merely padded values', () => {
    expect(pendingChanges({ ...saved, name: ' photo ' }, saved)).toEqual({
      name: null,
      metadata: null,
    })
  })

  it('reports the trimmed name apart from the metadata', () => {
    expect(pendingChanges({ ...saved, name: ' Dusk ' }, saved)).toEqual({
      name: 'Dusk',
      metadata: null,
    })
  })

  it('keeps the name out of the changed metadata', () => {
    const { name, metadata } = pendingChanges(
      { ...saved, altText: 'A sunset' },
      saved,
    )
    expect(name).toBeNull()
    expect(metadata?.altText).toBe('A sunset')
    expect(metadata?.customMetadata).toEqual({ credit: 'Jane' })
  })
})
