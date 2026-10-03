import { assertType, describe, expect, it } from 'vitest'
import * as z from 'zod'

import type { AssetDeliveryConfig, AssetKind } from '#cms/assets'
import type {
  CMSFieldMetaWithControl,
  ExternalField,
  ExternalFieldMeta,
  PropsOf,
} from '#schema'

import { defineComponent, field, getFieldMeta } from '#schema'

import type { AssetDelivery } from './types.js'

import { anchor } from './anchor.js'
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

  it('refuses the same asset twice in a list (multi)', () => {
    const schema = asset({ multiple: true })
    const entry = (image?: { rotate: 90 }) => ({
      $asset: true,
      id: UUID,
      kind: 'image',
      ...(image ? { image } : {}),
    })
    expect(schema.safeParse([entry()]).success).toBe(true)
    expect(schema.safeParse([entry(), entry()]).success).toBe(false)
    expect(schema.safeParse([entry(), entry({ rotate: 90 })]).success).toBe(
      false,
    )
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

  it('rejects a stored image edit when imageEdit is false', () => {
    const marker = { $asset: true, id: UUID, kind: 'image' }
    const edited = { ...marker, image: { rotate: 90 } }

    expect(asset({ imageEdit: false }).safeParse(marker).success).toBe(true)
    expect(asset({ imageEdit: false }).safeParse(edited).success).toBe(false)
    // The refinement must attach to a clone, never to the shared value schema.
    expect(asset().safeParse(edited).success).toBe(true)
  })

  it('passes imageEdit to both picker controls', () => {
    const controlOptions = (schema: z.ZodType) =>
      (getFieldMeta(schema) as CMSFieldMetaWithControl).control?.options as
        | { imageEdit?: boolean }
        | undefined

    expect(controlOptions(asset({ imageEdit: false }))?.imageEdit).toBe(false)
    expect(
      controlOptions(asset({ multiple: true, imageEdit: false }))?.imageEdit,
    ).toBe(false)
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
    // `accept` is a refinement, so no JSON Schema ever expressed it: one
    // shared `$defs` entry for every asset path loses nothing.
    const props = z.object({
      poster: asset({ accept: ['image'] }),
      clip: asset({ accept: ['video'] }),
    })
    const json = z.toJSONSchema(props, { io: 'input' })
    const defs = (json.$defs ?? {}) as unknown as Record<
      string,
      { properties: Record<string, { enum?: string[] }> }
    >

    expect(Object.keys(defs).toSorted()).toEqual([
      'AssetImageOptions',
      'AssetReference',
    ])
    expect(defs['AssetReference']?.properties['kind']?.enum).toEqual([
      'image',
      'video',
      'other',
    ])
  })

  // A `oneOf` here would make RJSF render the value's interior as form fields,
  // behind the custom control, so the value schema stays one flat object.
  it('emits the reference as a plain object, never a union', () => {
    const json = z.toJSONSchema(z.object({ poster: asset() }), { io: 'input' })
    const defs = (json.$defs ?? {}) as unknown as Record<
      string,
      { properties?: Record<string, unknown>; oneOf?: unknown }
    >
    const reference = defs['AssetReference']

    expect(reference).not.toHaveProperty('oneOf')
    expect(reference?.properties).toHaveProperty('alt')
    expect(reference?.properties).toHaveProperty('priority')
    expect(reference?.properties?.['image']).toMatchObject({
      anyOf: [{ $ref: '#/$defs/AssetImageOptions' }, { type: 'null' }],
    })
  })

  it('parses a bare marker and an edited image marker alike', () => {
    const schema = asset()
    const bare = {
      $asset: true,
      id: '11111111-1111-4111-8111-111111111111',
      kind: 'other',
    }
    expect(schema.safeParse(bare).success).toBe(true)
    expect(
      schema.safeParse({
        ...bare,
        kind: 'image',
        alt: 'A hero',
        priority: true,
        image: { crop: { x: 0, y: 0, width: 0.5, height: 1 }, rotate: 90 },
      }).success,
    ).toBe(true)
  })

  it('refuses image-only keys on a non-image marker but keeps alt', () => {
    const marker = {
      $asset: true,
      id: '11111111-1111-4111-8111-111111111111',
      kind: 'video',
      alt: 'A clip',
    }
    expect(asset().safeParse(marker).success).toBe(true)
    expect(asset().safeParse({ ...marker, priority: true }).success).toBe(false)
    expect(
      asset().safeParse({ ...marker, image: { rotate: 90 } }).success,
    ).toBe(false)
  })

  it('reports an unknown key inside image rather than dropping it', () => {
    const parsed = asset().safeParse({
      $asset: true,
      id: '11111111-1111-4111-8111-111111111111',
      kind: 'image',
      image: { cropp: { x: 0, y: 0, width: 1, height: 1 } },
    })
    expect(parsed.success).toBe(false)
    expect(z.prettifyError(parsed.error!)).toMatch(/unrecognized key/iu)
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

  // Nothing fills a default at read time, so a field the schema marks required
  // still reads as possibly absent.
  it('types a defaulted metadata field as optional', () => {
    const typedAsset = createAssetField(
      z.object({ license: z.string().default('CC') }),
    )

    typedAsset({
      map: ({ customMetadata }) => {
        assertType<string | undefined>(customMetadata?.license)
        return {}
      },
    })
  })

  it('shares a typed placement between asset() and richtext', () => {
    const typedAsset = createAssetField(z.object({ copyright: z.string() }))
    const placement = typedAsset.placement({
      accept: ['image'],
      image: { widths: [400] },
      map: ({ customMetadata }) => ({
        caption: customMetadata?.copyright,
        meta: { credited: !!customMetadata?.copyright },
      }),
    })

    const hero = typedAsset({ label: 'Hero', placement, imageEdit: false })
    const heroMeta = getFieldMeta(hero) as CMSFieldMetaWithControl &
      ExternalFieldMeta
    expect(heroMeta.resolverConfig).toEqual({ image: { widths: [400] } })
    expect(heroMeta.control?.options).toEqual({
      accept: ['image'],
      imageEdit: false,
    })
    type Props = PropsOf<{
      type: 'x'
      props: ReturnType<typeof field.object<{ hero: typeof hero }>>
    }>
    assertType<{ credited: boolean } | undefined>(
      ({} as Props).hero?.data?.meta,
    )

    const body = getFieldMeta(
      field.richtext({ assets: placement, figure: true }),
    )
    expect(body).toMatchObject({
      assets: { accept: ['image'], figure: true, map: placement.map },
    })
  })

  describe('overridable', () => {
    const metadata = field.object({
      copyright: field.string().optional(),
      aiGenerated: field.boolean(),
      altText: field.string().optional(),
      badge: field
        .discriminatedUnion('show', [
          field.object({
            show: z.literal(true),
            position: anchor(),
          }),
          z.object({ show: z.literal(false) }),
        ])
        .optional(),
    })
    const typed = createAssetField(metadata)
    const image = { $asset: true, id: UUID, kind: 'image' }

    it('accepts only non-reserved scalar keys of the bound schema', () => {
      typed({ overridable: ['copyright'] })
      // @ts-expect-error unknown key
      expect(() => typed({ overridable: ['missing'] })).toThrow('missing')
      // @ts-expect-error booleans carry a default
      expect(() => typed({ overridable: ['aiGenerated'] })).toThrow(
        'aiGenerated',
      )
      // @ts-expect-error reserved key
      expect(() => typed({ overridable: ['altText'] })).toThrow('reserved')
      // @ts-expect-error the unbound builder has no schema to pick from
      expect(() => asset({ overridable: ['copyright'] })).toThrow(
        'createAssetField',
      )
    })

    it('accepts dot paths to leaves through a discriminated union', () => {
      const schema = typed({ overridable: ['badge.position'] })
      const withPosition = (position: string) =>
        schema.safeParse({
          ...image,
          metadata: { 'badge.position': position },
        }).success

      expect(withPosition('se')).toBe(true)
      expect(withPosition('middle')).toBe(false)
      // @ts-expect-error the discriminator is a literal
      expect(() => typed({ overridable: ['badge.show'] })).toThrow('badge.show')
      // @ts-expect-error an object is no leaf
      expect(() => typed({ overridable: ['badge'] })).toThrow('"badge"')
    })

    it('validates a stored override against the picked keys', () => {
      const schema = typed({ overridable: ['copyright'] })
      const withMetadata = (metadata: unknown, kind = 'image') =>
        schema.safeParse({ ...image, kind, metadata }).success

      expect(withMetadata({ copyright: 'Someone else' })).toBe(true)
      expect(withMetadata({ aiGenerated: 'no' })).toBe(false)
      expect(withMetadata({ copyright: 'x' }, 'video')).toBe(false)
      expect(typed().safeParse({ ...image, metadata: {} }).success).toBe(false)
    })

    it('stamps the overrides on the field meta and hands the controls the keys', () => {
      const meta = getFieldMeta(
        typed({ caption: true, overridable: ['copyright'] }),
      ) as ExternalFieldMeta & CMSFieldMetaWithControl

      expect(meta.overrides?.keys).toEqual(['copyright'])
      expect(meta.control?.options).toMatchObject({
        caption: true,
        overrides: { keys: ['copyright'] },
      })
    })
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
