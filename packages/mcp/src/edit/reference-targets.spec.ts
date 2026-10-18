import { asset, link } from '@rblocks/core/fields'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import type { ComponentDescriptor } from '#registry/project-schema.js'

import { collectReferenceFields } from '#registry/reference-fields.js'

import { scanBag, scanReferences } from './reference-targets.js'

const props = z.object({
  image: asset(),
  gallery: asset({ multiple: true }),
  cta: link(),
})

const descriptor: ComponentDescriptor = {
  type: 'hero',
  propsSchema: {},
  slots: [],
  externalFields: [],
  richText: [],
  references: collectReferenceFields(props),
}

function insidePaths(path: string, value: unknown = 'x') {
  return scanReferences(descriptor, path, value, () => {}, {}).inside.map(
    (write) => write.path,
  )
}

describe('scanReferences', () => {
  it('refuses a write that builds half a reference', () => {
    expect(insidePaths('image.id')).toEqual(['image.id'])
  })

  it('refuses a write to a key the library row owns', () => {
    expect(insidePaths('image.kind')).toEqual(['image.kind'])
    expect(insidePaths('image.$asset')).toEqual(['image.$asset'])
  })

  it('allows a write to an authored key, at any depth below it', () => {
    expect(insidePaths('image.alt')).toEqual([])
    expect(insidePaths('image.priority')).toEqual([])
    expect(insidePaths('image.image')).toEqual([])
    expect(insidePaths('image.image.crop')).toEqual([])
    expect(insidePaths('image.image.crop.x')).toEqual([])
  })

  it('allows the authored keys of a list entry too', () => {
    expect(insidePaths('gallery.0.alt')).toEqual([])
    expect(insidePaths('gallery.0.id')).toEqual(['gallery.0.id'])
  })

  it('refuses every write inside a page link, which has no authored keys', () => {
    expect(insidePaths('cta.id')).toEqual(['cta.id'])
    expect(insidePaths('cta.alt')).toEqual(['cta.alt'])
  })

  it('treats the reference path itself as a target, not an inside write', () => {
    const scan = scanReferences(descriptor, 'image', 'some-id', () => {}, {})
    expect(scan.inside).toEqual([])
    expect(scan.targets.map((target) => target.path)).toEqual(['image'])
  })
})

function scannedKinds(schema: z.ZodType, bag: Record<string, unknown>) {
  const scan = scanBag(bag, { references: collectReferenceFields(schema) })
  return {
    targets: scan.targets.map((t) => `${t.path}:${t.constraint.kind}`),
    ambiguous: scan.ambiguous.length,
  }
}

describe('scanBag', () => {
  it('reads the union branch of each array item', () => {
    const schema = z.object({
      items: z.array(
        z.discriminatedUnion('kind', [
          z.object({ kind: z.literal('photo'), media: asset() }),
          z.object({ kind: z.literal('page'), media: link() }),
        ]),
      ),
    })
    const bag = {
      items: [
        { kind: 'photo', media: 'a' },
        { kind: 'page', media: 'p' },
      ],
    }
    expect(scannedKinds(schema, bag)).toEqual({
      targets: ['items.0.media:asset', 'items.1.media:link'],
      ambiguous: 0,
    })
  })

  it('skips a reference written into a branch the value does not take', () => {
    const schema = z.object({
      block: z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('photo'), media: asset() }),
        z.object({ kind: z.literal('text'), text: z.string() }),
      ]),
    })
    const bag = { block: { kind: 'text', media: 'a' } }
    expect(scannedKinds(schema, bag).targets).toEqual([])
  })

  it('allows a write inside a field of the branch the value takes', () => {
    const schema = z.object({
      block: z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('photo'), media: asset() }),
        z.object({
          kind: z.literal('embed'),
          media: z.object({ id: z.string(), url: z.string() }),
        }),
      ]),
    })
    const bag = { 'block.kind': 'embed', 'block.media.id': 'x' }
    const scan = scanBag(bag, { references: collectReferenceFields(schema) })
    expect(scan.inside).toEqual([])
  })

  it('checks every discriminator value an option accepts', () => {
    const schema = z.object({
      block: z.discriminatedUnion('kind', [
        z.object({ kind: z.literal(['photo', 'image']), media: asset() }),
        z.object({ kind: z.literal('page'), media: link() }),
      ]),
    })
    const bag = { block: { kind: 'page', media: 'p' } }
    expect(scannedKinds(schema, bag)).toEqual({
      targets: ['block.media:link'],
      ambiguous: 0,
    })
  })
})
