import { asset, link } from '@rblocks/core/fields'
import { expect, it } from 'vitest'
import * as z from 'zod'

import type { ComponentDescriptor } from '#registry/project-schema.js'

import { collectReferenceFields } from '#registry/reference-fields.js'

import type { ReferenceResolutions } from './reference-check.js'

import {
  PAGE_ROW,
  PAGE_TARGET,
  READY_IMAGE,
  READY_IMAGE_MARKER,
  READY_VIDEO,
} from './__fixtures__/resolutions.js'
import { referenceProblems } from './reference-check.js'

const IMAGE_ID = READY_IMAGE.id
const VIDEO_ID = READY_VIDEO.id

const props = z.object({
  image: asset(),
  gallery: asset({ multiple: true }),
  poster: asset({ accept: ['video'] }),
  cta: link(),
  product: link({ documentType: 'product' }),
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

const resolutions: ReferenceResolutions = {
  assets: new Map([
    [IMAGE_ID, READY_IMAGE],
    [VIDEO_ID, READY_VIDEO],
  ]),
  links: new Map([[PAGE_ROW, PAGE_TARGET]]),
  items: new Map(),
}

function resolve(bag: Record<string, unknown>) {
  const { messages } = referenceProblems(bag, descriptor, resolutions)
  return { bag, problems: messages }
}

it('builds every list entry, whichever form each takes', () => {
  const { bag, problems } = resolve({
    gallery: [IMAGE_ID, { id: VIDEO_ID, kind: 'image' }],
  })
  expect(problems).toEqual([])
  expect(bag['gallery']).toEqual([
    { $asset: true, id: IMAGE_ID, kind: 'image' },
    { $asset: true, id: VIDEO_ID, kind: 'video' },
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
    { image: READY_IMAGE_MARKER },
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
    media: READY_IMAGE_MARKER,
  })
})

it('builds nothing when the write does not say which branch it is', () => {
  const { bag, problems } = resolve({ 'block.media': IMAGE_ID })
  expect(problems[0]).toContain('asset or link')
  expect(bag['block.media']).toBe(IMAGE_ID)
})

it('builds the field of the branch the node is in when the write leaves the discriminator out', () => {
  const bag: Record<string, unknown> = { 'block.media': IMAGE_ID }
  const { messages } = referenceProblems(bag, descriptor, resolutions, {
    block: { kind: 'photo', media: IMAGE_ID },
  })
  expect(messages).toEqual([])
  expect(bag['block.media']).toEqual(READY_IMAGE_MARKER)
})

it('refuses a page whose type the link field does not take', () => {
  const { problems } = resolve({ product: PAGE_ROW })
  expect(problems[0]).toContain('links only "product" pages')
})

it('leaves the accept list to the field schema', () => {
  // The built value carries the resolved kind, so the field's refinement is what rejects it.
  const { bag, problems } = resolve({ poster: IMAGE_ID })
  expect(problems).toEqual([])
  expect(bag['poster']).toMatchObject({ kind: 'image' })
  expect(props.shape.poster.safeParse(bag['poster']).success).toBe(false)
})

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
    ...READY_IMAGE_MARKER,
    alt: 'Sunrise over the bay',
    priority: true,
    image: { crop: { x: 0, y: 0, width: 0.5, height: 1 }, rotate: 90 },
  })
  expect(props.shape.image.safeParse(bag['image']).success).toBe(true)
})

it('drops everything that is neither the id nor an authored key', () => {
  const { bag } = resolve({
    image: { id: IMAGE_ID, width: 1, bogus: 1 },
  })

  expect(bag['image']).toEqual(READY_IMAGE_MARKER)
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
