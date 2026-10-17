import type { Faker } from '@faker-js/faker'

import { linkMarker } from '@rblocks/core/fields'

import { times } from '#arrays.js'

import { sentence, title } from './text.js'

/** A page content can link to. */
export interface PageLink {
  documentId: string
  slugPath: string
  name: string
}

interface PmNode {
  type: string
  attrs?: Record<string, unknown>
  marks?: { type: string; attrs: Record<string, unknown> }[]
  content?: PmNode[]
  text?: string
}

function text(value: string): PmNode {
  return { type: 'text', text: value }
}

export function linkTo(page: PageLink) {
  return linkMarker(page.documentId, page.slugPath)
}

function linked(page: PageLink): PmNode {
  return {
    type: 'text',
    text: page.name,
    marks: [
      {
        type: 'link',
        attrs: {
          kind: 'document',
          document: linkTo(page),
        },
      },
    ],
  }
}

function maybeLink(faker: Faker, links: readonly PageLink[]) {
  if (links.length === 0 || !faker.datatype.boolean(0.35)) return []
  return [linked(faker.helpers.arrayElement(links)), text('. ')]
}

function paragraph(faker: Faker, links: readonly PageLink[]): PmNode {
  return {
    type: 'paragraph',
    content: times(faker.number.int({ min: 2, max: 5 }), () => [
      text(`${sentence(faker)} `),
      ...maybeLink(faker, links),
    ]).flat(),
  }
}

function heading(value: string, level: number): PmNode {
  return { type: 'heading', attrs: { level }, content: [text(value)] }
}

function maybeList(faker: Faker): PmNode[] {
  if (!faker.datatype.boolean(0.3)) return []
  const items = times(faker.number.int({ min: 3, max: 6 }), () => ({
    type: 'listItem',
    content: [{ type: 'paragraph', content: [text(sentence(faker))] }],
  }))
  return [{ type: 'bulletList', content: items }]
}

function maybeFigure(faker: Faker, images: readonly string[]): PmNode[] {
  if (images.length === 0 || !faker.datatype.boolean(0.4)) return []
  const id = faker.helpers.arrayElement(images)
  return [{ type: 'asset', attrs: { id, kind: 'image' } }]
}

interface BodyOptions {
  sections: number
  links: readonly PageLink[]
  images: readonly string[]
}

function section(faker: Faker, level: number, { links, images }: BodyOptions) {
  return [
    heading(title(faker), level),
    ...times(faker.number.int({ min: 1, max: 3 }), () =>
      paragraph(faker, links),
    ),
    ...maybeList(faker),
    ...maybeFigure(faker, images),
  ]
}

/** A long-form richtext body: headed sections of linked paragraphs, lists and figures. */
export function body(faker: Faker, options: BodyOptions) {
  return {
    type: 'doc',
    content: times(options.sections, (s) =>
      section(faker, s === 0 ? 2 : 3, options),
    ).flat(),
  }
}
