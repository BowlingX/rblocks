import { asset, link } from '@rblocks/core/fields'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import type { ComponentDescriptor } from '../registry/project-schema.js'

import { collectReferenceFields } from '../registry/reference-fields.js'
import { scanReferences } from './reference-targets.js'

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
  return scanReferences(descriptor, path, value, () => {}).inside.map(
    (write) => write.path,
  )
}

describe('scanReferences', () => {
  it('refuses a write that builds half a reference', () => {
    expect(insidePaths('image.id')).toEqual(['image.id'])
  })

  it('refuses a write to a snapshot key, which the library row owns', () => {
    expect(insidePaths('image.width')).toEqual(['image.width'])
    expect(insidePaths('image.thumbhash')).toEqual(['image.thumbhash'])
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
    const scan = scanReferences(descriptor, 'image', 'some-id', () => {})
    expect(scan.inside).toEqual([])
    expect(scan.targets.map((target) => target.path)).toEqual(['image'])
  })
})
