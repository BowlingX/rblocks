import { asset, link } from '@rblocks/core/fields'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { EditOp } from './ops.js'
import type { ReferenceResolutions } from './reference-check.js'
import type { ResolvedAsset } from './resolve-assets.js'

import { collectReferenceFields } from '../registry/reference-fields.js'
import { referenceIdsOf, referenceProblems } from './reference-check.js'

const IMAGE_ID = '019f9fff-3882-703d-9ffe-f91cf3decf2a'
const VIDEO_ID = '019f9fff-380d-7b8c-8c9b-3a474a93c567'
const PAGE_ROW = '019fa003-06b5-7f93-8feb-6538453c17f7'

const props = z.object({
  image: asset(),
  gallery: asset({ multiple: true }),
  poster: asset({ accept: ['video'] }),
  cta: link(),
  slides: z.array(z.object({ image: asset() })),
  block: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('photo'), media: asset() }),
    z.object({ kind: z.literal('page'), media: link() }),
  ]),
})

const descriptor: ComponentDescriptor = {
  type: 'hero',
  propsSchema: {},
  slots: [],
  externalFields: [],
  richText: [],
  references: collectReferenceFields(props),
}

const image: ResolvedAsset = {
  id: IMAGE_ID,
  kind: 'image',
  width: 1920,
  height: 1330,
  thumbhash: 'abc',
}

const video: ResolvedAsset = {
  id: VIDEO_ID,
  kind: 'video',
  width: 1280,
  height: 720,
  thumbhash: null,
}

const resolutions: ReferenceResolutions = {
  assets: new Map([
    [IMAGE_ID, image],
    [VIDEO_ID, video],
  ]),
  links: new Map([
    [PAGE_ROW, { documentId: 'doc-1', slugPath: 'greek-getaway' }],
  ]),
}

function resolve(bag: Record<string, unknown>) {
  const { messages } = referenceProblems(bag, descriptor, resolutions)
  return { bag, problems: messages }
}

describe('referenceProblems', () => {
  it('builds every list entry, whichever form each takes', () => {
    const { bag, problems } = resolve({
      gallery: [IMAGE_ID, { id: VIDEO_ID, kind: 'image', width: 1 }],
    })
    expect(problems).toEqual([])
    expect(bag['gallery']).toEqual([
      {
        $asset: true,
        id: IMAGE_ID,
        kind: 'image',
        width: 1920,
        height: 1330,
        thumbhash: 'abc',
      },
      {
        $asset: true,
        id: VIDEO_ID,
        kind: 'video',
        width: 1280,
        height: 720,
        thumbhash: null,
      },
    ])
  })

  it('empties a list field cleared with null', () => {
    const { bag } = resolve({ gallery: null })
    expect(bag['gallery']).toEqual([])
  })

  it('refuses a list where the field holds one reference', () => {
    const { problems } = resolve({ image: [IMAGE_ID] })
    expect(problems[0]).toContain('holds one asset reference, not a list')
  })

  it('refuses a single id where the field holds a list', () => {
    const { problems } = resolve({ gallery: IMAGE_ID })
    expect(problems[0]).toContain('pass an array')
  })

  it('names the accepted forms when no id can be found', () => {
    const { problems } = resolve({ image: { url: '/uploads/hero.jpg' } })
    expect(problems[0]).toContain('takes an id')
  })

  it('resolves a reference nested below the written path', () => {
    const { bag, problems } = resolve({
      slides: [{ image: IMAGE_ID }, { image: null }],
    })
    expect(problems).toEqual([])
    expect(bag['slides']).toEqual([
      { image: { ...image, $asset: true } },
      { image: null },
    ])
  })

  it('builds the field of the union branch the value selects', () => {
    const { bag, problems } = resolve({
      block: { kind: 'photo', media: IMAGE_ID },
    })
    expect(problems).toEqual([])
    expect(bag['block']).toEqual({
      kind: 'photo',
      media: { ...image, $asset: true },
    })
  })

  it('builds nothing when the write does not say which branch it is', () => {
    // `block.media` is an asset in one branch and a page link in the other;
    // guessing would store a reference of the wrong kind.
    const { bag, problems } = resolve({ 'block.media': IMAGE_ID })
    expect(problems[0]).toContain('asset or link')
    expect(bag['block.media']).toBe(IMAGE_ID)
  })

  it('leaves the accept list to the field schema', () => {
    // The built value carries the resolved kind, so the refinement on the
    // field is what rejects it — this layer only refuses to invent one.
    const { bag, problems } = resolve({ poster: IMAGE_ID })
    expect(problems).toEqual([])
    expect(bag['poster']).toMatchObject({ kind: 'image' })
    expect(props.shape.poster.safeParse(bag['poster']).success).toBe(false)
  })

  // The rule the two tests either side of this one encode together: snapshot
  // keys are replaced from the row, authored keys pass through, the rest go.
  it('keeps the authored keys a caller wrote beside the id', () => {
    const { bag, problems } = resolve({
      image: {
        id: IMAGE_ID,
        alt: 'Sunrise over the bay',
        priority: true,
        image: { crop: { x: 0, y: 0, width: 0.5, height: 1 }, rotate: 90 },
      },
    })

    expect(problems).toEqual([])
    expect(bag['image']).toEqual({
      ...image,
      $asset: true,
      alt: 'Sunrise over the bay',
      priority: true,
      image: { crop: { x: 0, y: 0, width: 0.5, height: 1 }, rotate: 90 },
    })
    expect(props.shape.image.safeParse(bag['image']).success).toBe(true)
  })

  it('drops everything that is neither the id nor an authored key', () => {
    const { bag } = resolve({
      image: { id: IMAGE_ID, width: 1, thumbhash: 'nope', bogus: 1 },
    })

    expect(bag['image']).toEqual({ ...image, $asset: true })
  })

  it('leaves an invalid authored value to the field schema', () => {
    const { bag, problems } = resolve({
      image: {
        id: IMAGE_ID,
        image: { crop: { x: 5, y: 0, width: 1, height: 1 } },
      },
    })

    expect(problems).toEqual([])
    expect(props.shape.image.safeParse(bag['image']).success).toBe(false)
  })
})

describe('referenceIdsOf', () => {
  const ops: EditOp[] = [
    {
      op: 'add_component',
      parent: 'root',
      type: 'hero',
      props: { image: IMAGE_ID, cta: PAGE_ROW },
    },
    {
      op: 'set_props',
      node: 'node-1',
      patch: { gallery: [VIDEO_ID, { id: IMAGE_ID }] },
    },
    { op: 'delete', node: 'node-2' },
  ]

  it('collects the ids of both kinds across a batch', () => {
    expect(referenceIdsOf(ops, [descriptor])).toEqual({
      assets: [IMAGE_ID, VIDEO_ID],
      links: [PAGE_ROW],
    })
  })

  it('collects nothing for a component that declares no references', () => {
    expect(referenceIdsOf(ops, [{ ...descriptor, references: [] }])).toEqual({
      assets: [],
      links: [],
    })
  })
})
