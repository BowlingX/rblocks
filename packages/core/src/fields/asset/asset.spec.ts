import { assertType, describe, expect, it } from 'vitest'
import { z } from 'zod'

import type { AssetDeliveryConfig, AssetKind } from '#cms/assets'
import type {
  CMSFieldMetaWithControl,
  ExternalField,
  ExternalFieldMeta,
  PropsOf,
} from '#schema'

import { defineComponent, field, getFieldMeta } from '#schema'

import type { AssetDelivery } from './types.js'

import { asset, createAssetField } from './asset.js'
import { ASSET_CONTROL_NAME, ASSET_LIST_CONTROL_NAME } from './control-names.js'
import { assetMarker } from './helpers.js'

const UUID = 'a1b2c3d4-1234-4abc-8def-1234567890ab'

describe('asset() field', () => {
  it('registers combined external + control meta (single)', () => {
    const schema = asset({
      label: 'Hero',
      accept: ['image'],
      image: { widths: [400] },
    })
    const meta = getFieldMeta(schema) as ExternalFieldMeta &
      CMSFieldMetaWithControl
    expect(meta.widget).toBe('external')
    expect(meta.resolver).toBe('blocks:asset')
    expect(meta.refetch).toBe('always')
    expect(meta.control?.name).toBe(ASSET_CONTROL_NAME)
    expect((meta.resolverConfig as AssetDeliveryConfig).image).toEqual({
      widths: [400],
    })
    expect(typeof (meta as ExternalFieldMeta).select).toBe('function')
    expect(meta.labelPosition).toBe('top')
  })

  it('allows overriding the top label default', () => {
    const schema = asset({ labelPosition: 'side' })
    const meta = getFieldMeta(schema) as ExternalFieldMeta
    expect(meta.labelPosition).toBe('side')
  })

  it('serializes a transform builder into the resolver config', () => {
    const schema = asset({
      image: {
        widths: [400],
        transform: { build: () => 'rs:fill:0:300/q:70' },
      },
    })
    const meta = getFieldMeta(schema) as ExternalFieldMeta
    expect((meta.resolverConfig as AssetDeliveryConfig).image).toEqual({
      widths: [400],
      transform: 'rs:fill:0:300/q:70',
    })
  })

  it('uses the list control and caps maxItems (multi)', () => {
    const schema = asset({ multiple: true, maxItems: 5 })
    const meta = getFieldMeta(schema) as CMSFieldMetaWithControl
    expect(meta.control?.name).toBe(ASSET_LIST_CONTROL_NAME)
    const options = meta.control?.options as { maxItems: number } | undefined
    expect(options?.maxItems).toBe(5)
  })

  it('collects an external descriptor with resolverConfig + select', () => {
    const component = defineComponent({
      type: 'hero',
      props: field.object({ hero: asset({ image: { widths: [800] } }) }),
    })
    const descriptor = component.externalFields.find(
      (d) => d.path.join('.') === 'hero',
    )
    expect(descriptor?.resolver).toBe('blocks:asset')
    const config = descriptor?.resolverConfig as AssetDeliveryConfig | undefined
    expect(config?.image).toEqual({ widths: [800] })
    expect(typeof descriptor?.select).toBe('function')
  })

  it('validates the accept restriction from the marker kind', () => {
    const schema = asset({ accept: ['image'] })
    expect(
      schema.safeParse({ $asset: true, id: UUID, kind: 'image' }).success,
    ).toBe(true)
    expect(
      schema.safeParse({ $asset: true, id: UUID, kind: 'video' }).success,
    ).toBe(false)
    expect(schema.safeParse(null).success).toBe(true)
  })

  it('keeps accept lists independent across fields of one props schema', () => {
    // All asset fields share one value schema instance, so a per-field
    // `accept` must attach to a clone and never to the shared one.
    const marker = (kind: AssetKind) => assetMarker(UUID, kind)
    const props = z.object({
      poster: asset({ accept: ['image'] }),
      clip: asset({ accept: ['video'] }),
      either: asset(),
    })

    expect(
      props.safeParse({
        poster: marker('image'),
        clip: marker('video'),
        either: marker('other'),
      }).success,
    ).toBe(true)
    expect(
      props.safeParse({ poster: marker('video'), clip: marker('video') })
        .success,
    ).toBe(false)
    expect(
      props.safeParse({ poster: marker('image'), clip: marker('image') })
        .success,
    ).toBe(false)
    expect(
      props.safeParse({
        poster: marker('image'),
        clip: marker('video'),
        either: marker('video'),
      }).success,
    ).toBe(true)
  })

  it('shares one definition across asset fields, which accept never narrowed', () => {
    // `accept` is a refinement, so no JSON Schema ever expressed it — one
    // shared `$defs` entry for every asset path loses nothing.
    const props = z.object({
      poster: asset({ accept: ['image'] }),
      clip: asset({ accept: ['video'] }),
    })
    const json = z.toJSONSchema(props, { io: 'input' })
    const defs = (json.$defs ?? {}) as unknown as Record<
      string,
      { properties: { kind: { enum: string[] } } }
    >

    expect(Object.keys(defs)).toEqual(['AssetReference'])
    expect(defs['AssetReference']?.properties.kind.enum).toEqual([
      'image',
      'video',
      'other',
    ])
  })

  it('createAssetField types customMetadata from the metadata schema', () => {
    const metadataSchema = z.object({ copyright: z.string().optional() })
    const typedAsset = createAssetField(metadataSchema)

    const schema = typedAsset({
      map: ({ customMetadata }) => {
        assertType<string | undefined>(customMetadata?.copyright)
        return { meta: { copyright: customMetadata?.copyright ?? null } }
      },
    })

    const meta = getFieldMeta(schema) as ExternalFieldMeta
    expect(meta.resolver).toBe('blocks:asset')
    expect(typeof meta.select).toBe('function')

    type Props = PropsOf<{
      type: 'x'
      props: ReturnType<typeof field.object<{ hero: typeof schema }>>
    }>
    const props = {} as Props
    assertType<{ copyright: string | null } | undefined>(props.hero?.data?.meta)
  })

  it('exposes ExternalField<AssetDelivery> via PropsOf', () => {
    const component = defineComponent({
      type: 'media',
      props: field.object({
        hero: asset(),
        gallery: asset({ multiple: true }),
      }),
    })
    type Props = PropsOf<typeof component>
    const props = {} as Props
    // single is null until an asset is picked
    assertType<ExternalField<AssetDelivery, unknown> | null>(props.hero)
    assertType<AssetDelivery | undefined>(props.hero?.data)
    assertType<AssetDelivery[] | undefined>(props.gallery?.data)
  })
})
